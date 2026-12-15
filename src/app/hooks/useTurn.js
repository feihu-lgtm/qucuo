import { useCallback, useMemo, useRef } from "react";
import { gameActions, gameStore, subscribeGameReplaced, getGameEpoch, isGameEpochStale, allocProseSeq, commitCompanionDuoOutcome } from "../../store/gameStore.js";
import { applyDuoOutcome } from "../../domain/rules/companion/companionBonds.js";
import { snapshotIntentPending } from "../../store/intentPendingStore.js";
import { applyResult } from "../../features/run.js";
import { parseLocalCommand } from "../../engine/localCommands.js";
import { shouldThrottleMovement } from "../../features/map/logic.js";
import { consumeDuelRequest } from "./useDuel.js";
import { ACTION_KINDS } from "../../domain/rules/intent/actionKinds.js";
import { presentError } from "../../utils/apiErrors.js";
import { turnErrorEntry } from "../../domain/rules/log/turnErrors.js";
import { step as traceStep } from "../../infra/actionTrace.js";
import { addAiGenRecord, getTurnContext, PHASE, turnMonitor } from "../../infra/turnMonitor.js";
import { burnSquare, consumeArrival } from "../../domain/rules/map/mapSquares.js";
import { createTurnStaleCheck, replayableCommand } from "./useUndo.js";
import { resolveInnerBlockedSummary, showOuterNoExitNotice } from "./blockedMovementNotice.js";
import { classifyActCommand } from "../../engine/commands/index.js";
import { routeAutoInput } from "../../domain/rules/input/compositeInput.js";
import { getPresentNpcs } from "../../domain/rules/state/fields.js";
import { lookNpc } from "../../features/npc/social.js";
import { parseDir } from "../../utils/mudHelpers.js";
import { captureSnapshot, playTurn } from "../../engine/playTurn.js";
import { resolveIntent } from "../../engine/turn/resolveIntent.js";
import { createTurnContext } from "../../engine/turn/turnContext.js";
import { executeJudgeRoutes } from "./judgeRoutes.js";
import { settleInBackground } from "./settleBackfill.js";
import { lookInBackground } from "./lookBackfill.js";
import { startRoadResolution } from "./roadResolutionBackfill.js";
import { lookNpcInBackground } from "./npcLookBackfill.js";
import { chatterLogText, chatterNoteText, companionChatterTick } from "../../features/npc/companionChatter.js";
import { askStoryteller } from "../../engine/ports/storyteller.js";
import { stampLogEntries } from "../../domain/rules/log/logTypes.js";
import { addTurnError, applySquareOps, clearActiveTraceId, featureCtx as runtimeCtx, registerRuntime, setActiveTraceId } from "../runtime/gameRuntime.js";
import { receiptActionResult } from "../../features/receipts/logic.js";
import { sessionUiStore, setGambleSession } from "../../store/sessionUiStore.js";
import { appendDayMaterial } from "./useNotes.js";
import { displayNameOf } from "../../domain/rules/companion/displayName.js";
import { afterDuel } from "./postDuelQueue.js";
import { installAiGenRecorder } from "../runtime/aiGenRecorder.js";

// 全流程日志的持久层：每次 AI 生成（心账、书信、端详、正文……）都记一条，随存档导出、卷宗可检索。
// 模块级装一次——useTurn 是主回合钩子，进游戏必定加载。
installAiGenRecorder(addAiGenRecord);

// 插话落账回合尾巴（#776 定夺）：同伴互怼的 bonds/心账/携物转移属上一成功回合的账，
// 但 AI 插话常在下一回合飞行中才回来——直接落会被本回合空输出回滚一起抹掉（实证）。
// 回合在飞时挂起到尾巴队列，等本回合 commit 或回滚落定后再落；落账时按存档 epoch 重查，
// 换档丢弃。不走 dispatchCommand（那是整条命令调度，不是状态落账），也不新开并行子系统。
let turnsInFlight = 0;
const duoOutcomeTail = [];
function flushDuoOutcomeTail() {
  if (turnsInFlight > 0 || !duoOutcomeTail.length) return;
  while (duoOutcomeTail.length) {
    const entry = duoOutcomeTail.shift();
    if (isGameEpochStale(entry.epoch)) continue; // 换档丢弃
    try { entry.apply(); } catch { /* 尾巴落账异常静默——插话账不炸回合 */ }
  }
}

// 回合入口的 React 胶水：组 env → resolveIntent（识别/裁决）→ createTurnContext
// → playTurn（narrateTurn → finalizeTurn）→ setState。
// 例外路径（不进四段）：whisper 私聊旁白走 talkToNarrator 旁路；本地命令、
// META_QUERY、内层移动、格子命中等由 resolveIntent 判 { proceed:false } 就地了结。
export function useTurn({
  loading, gm, apiCfg, interactMode, activeTarget, activeGroundItem, talkTarget,
  pendingTalks, pendingQuestBranch, nsfwOn, effectiveSpecialNow,
  talkToNarrator, changePendingTalks, lastMoveRef, captureUndo,
  turnGenerationRef, onTurnsInvalidated, talkBusyRef, setCmdHistory, setHistIdx, setInput, setLoading,
  waitTimerRef, setWaitSecs,
  noteAction,
  autoTravelRef, clearRouteQueue, setCommandPhase, dispatchCommand,
  prerunSquares,
  setVarTree, setGambleNegotiation, setActiveTarget, setDuelPending,
  setPendingQuestBranch, jotNote, intentRouterRef, addLog: addLogProp,
}) {
  // Store 直读（路线一）：游戏状态字段在回调内 gameStore.getState() 现取进 env.state；
  // 各 setter 写走 gameActions；varTreeRef/timeRef 退化为以 store 为源的读写 shim
  // 透给 env.refs（varTree 真正的写仍走传入的 setVarTree——Worker 4 收口前不动）。
  const { setLog, setConvo, setTime, setFlags, setInv, setRoom, setChar, setDao, setExp, setPot, setSkills, setMapData, setCompanionState, setClaimedMilestones } = gameActions;
  turnMonitor.setGameClockReader(() => gameStore.getState().time);
  // 缺省走 gameActions（路线一）；测试可直接注入自己的 addLog。
  const addLog = useCallback(addLogProp || ((lines) => setLog((p) => [...p, ...stampLogEntries(lines, gameStore.getState().time)])), [addLogProp]);
  const actRef = useRef(null);
  const act = useCallback(async (rawCmd, extraReplies = [], opts = {}) => {
    // 天机落账卡结构化动作：系统边界确定性执行——按 id 寻址、不经 intent
    // 识别（行动识别关闭同样生效），写账走 applyResult 统一边界，不绕 commitRound。
    if (rawCmd && typeof rawCmd === "object" && rawCmd.type === "effectReceipt") {
      // 走调度队列排队执行：叙事回合进行中点落账卡，不得插队 captureUndo
      // 把回合前检查点替换成半截回合的快照（回滚会落成半成品状态）。
      if (!opts.schedulerManaged) {
        return dispatchCommand("effectReceipt", () => actRef.current(rawCmd, extraReplies, { ...opts, schedulerManaged: true }), { displayText: `落账·${rawCmd.name || rawCmd.op}` });
      }
      const result = receiptActionResult(gameStore.getState(), rawCmd);
      if (!result) return;
      // 仅在有实际状态变更时捕获回滚点：纯日志 no-op（满血拒服、已佩挂/已上阵
      // 的幂等提示）不该抹掉上一动作的回滚能力。
      if (result.changes && Object.keys(result.changes).length) captureUndo();
      return applyResult(runtimeCtx(), result, { feature: `receipt.${rawCmd.op}` });
    }
    if (!rawCmd.trim()) return;
    if (!opts.schedulerManaged) {
      const commandText = rawCmd.trim();
      // 单轨自动分流（docs 终版）：裸输入（玩家亲手敲的一句话，不带任何内部
      // opts/extraReplies）按内容路由——整句纯看走免费端详，整句纯搭话走免费
      // talk 路，其余整句进行动扣 1 回合。interactMode 的 action/talk 都按
      // 自动处理，只有 whisper/pigeon 保持原有语义。
      const nakedSubmit = !extraReplies?.length && !Object.values(opts).some(Boolean);
      if (nakedSubmit && (interactMode === "action" || interactMode === "talk")) {
        const route = routeAutoInput(commandText, getPresentNpcs(gameStore.getState()));
        if (route.kind === "lookNpc") {
          setInput("");
          setCmdHistory(p => [commandText, ...p].slice(0, 50));
          setHistIdx(-1);
          applyResult(runtimeCtx(), lookNpc(gameStore.getState(), route.npc));
          setActiveTarget(route.npc.name);
          lookNpcInBackground(route.npc, [], { addLog, setTime, setConvo, setLog, noteAction });
          return;
        }
        if (route.kind === "talk") opts = { ...opts, talk: true };
        else if (interactMode === "talk") opts = { ...opts, forceAction: true };
      }
      const isTalkCommand = (opts.talk || interactMode === "talk") && !opts.forceLayer && !opts.forceAction;
      const st0 = gameStore.getState();
      // 地宫共屏自由叙事：人在地宫房间里，外城本地命令与大地图移动不参与分类（同 resolveIntent 的 inDungeon 口径）
      const localCommand = isTalkCommand || opts.dungeonScene ? null : parseLocalCommand(commandText, { ...st0, isTalk: isTalkCommand, convo: st0.convo }, { surface: "web" });
      const effModeForClassify = opts.talk ? "talk" : (opts.forceAction ? "action" : interactMode);
      const commandId = classifyActCommand({ rawCmd: commandText, opts, interactMode: effModeForClassify, localCommand, isMove: !opts.dungeonScene && !!parseDir(commandText) });
      setInput("");
      return dispatchCommand(commandId, () => actRef.current(rawCmd, extraReplies, { ...opts, schedulerManaged: true }), { displayText: opts.displayCmd || commandText });
    }
    // 排队时别的动作可能已结算本阶段，或让交付条件失效。
    if (opts.questPanelStage && !opts.questPanelStage.isCurrent()) return { ok: false, stale: true };
    const cmd = rawCmd.trim(), isStale = createTurnStaleCheck(turnGenerationRef);
    const effMode = opts.talk ? "talk" : (opts.forceAction ? "action" : interactMode);
    const parent = getTurnContext() || opts.turn;
    const _trace = parent?.phase === PHASE.MACHINE && (!parent.background || parent.commandId === "actWhisper")
      ? parent
      : turnMonitor.start(opts.displayCmd || cmd, { raw: rawCmd, source: opts.forceLayer ? "button" : "command", parentId: parent?.id, passive: loading, commandId: "actRouter" });
    if (parent === _trace) _trace.awaitingSettlement = true;
    setActiveTraceId(_trace.id);
    const applyLocal = (result, feature) => applyResult(runtimeCtx(), result, { turn: _trace, feature });
    let summary, result, undoHandle;
    turnsInFlight += 1;
    try {
    const stopAutoTravel = (encounter) => {
      const hostile = Boolean(encounter?.hostile); if (!autoTravelRef.current) return void intentRouterRef?.current?.fireEvent?.("encounter", { hostile }); // 只有 hostile 路遇应验「遇敌」，手动走动同样
      const dropped = clearRouteQueue();
      autoTravelRef.current = false;
      const message = `  ⚠ 路上撞见生人，自动赶路就此打住（余下 ${dropped} 程未走）。要接着走，另点目的地即可。`;
      addLog([{ t: "sys", text: message, standalone: true }]);
      intentRouterRef?.current?.fireEvent?.("encounter", { hostile }); intentRouterRef?.current?.expireTriggers?.(_trace); // 路遇应验遇敌步；行程中断，其余触发器过期
    };

    // 移动节流属调度职责，留在 hook；须先于 whisper 分支判定（原顺序）。
    if (opts.forceLayer) {
      const now = Date.now();
      if (shouldThrottleMovement({
        forceLayer: opts.forceLayer,
        autoTravel: opts.autoTravel,
        elapsed: now - lastMoveRef.current,
      })) return;
      if (!opts.autoTravel) lastMoveRef.current = now;
    }

    // 例外路径：私聊旁白不经四段流水线——串行锁 + talkToNarrator 旁路。
    // 一条还在跑时不允许真的发出第二条——否则两条并发会读到同一份
    // 发送前的 convo（历史一样），且流式占位用的 logIdx.current 是共享 ref，两条
    // 回调互相踩踏，表现为"日志一下出两条/重复"。用 talkBusyRef（同步 ref，不等
    // re-render）挡住极快连点；输入框允许预打字，只拦实际发送。
    // W-INPUT：opts.whisper 是胶囊/前缀直通的单条私语，与旧 interactMode 同路。
    if (interactMode === "whisper" || opts.whisper) {
      if (talkBusyRef.current || pendingTalks > 0) {
        addLog([{ t: "sys", text: "  旁白还在回话，稍候再说下一句。" }]);
        return;
      }
      talkBusyRef.current = true;
      setCmdHistory(p => [cmd, ...p].slice(0, 50));
      setHistIdx(-1);
      // 教程任务「四宅家产」触发点之三：跟旁白聊到溪边小屋（幂等）
      if (/溪边小屋/.test(cmd)) setFlags(f => f.includes("tutorial_estate_started") ? f : [...f, "tutorial_estate_started"]);
      await talkToNarrator(cmd, { isStale, turn: _trace });
      return;
    }
    // 撤销点 deferred（#776 Review 实证）：回合前捕但只在 playTurn ok 后 install——
    // 空输出判败/异常/stale 一律 discard，上一格回滚点原样保留（不空转吃撤销链）。
    // 撤销点顺带记下这句原话：「重来」回滚后照它再提交一遍（带函数句柄的任务面板动作不记）。
    const replay = replayableCommand(rawCmd, extraReplies, opts);
    undoHandle = !opts.keepUndo
      ? (captureUndo.deferred ? captureUndo.deferred(_trace, { replay }) : captureUndo(_trace, { replay }))
      : null;

    const turnEpoch = getGameEpoch();
    const env = {
      cmd, opts, extraReplies, interactMode: effMode, apiCfg, gm, _trace, isStale,
      // WO-16F-F2a：判官路由执行器（app 层）注入——engine 只调句柄不反引 features
      executeJudgeRoutes,
      proseEpochGuard: () => isGameEpochStale(turnEpoch),
      proseEpoch: turnEpoch,
      // 段落 seq 同步分配器：zustand 写读同步，同一 tick 内先读再写即原子——
      // 同回合连写（连搭话）各自拿到不重叠的 seq 区间。谱系缺失时顺手补建根
      // 分支（新开一局/老存档首写都经此路落地）。
      proseSeqAlloc: allocProseSeq,
      pending: snapshotIntentPending(),
      state: {
        ...gameStore.getState(),
        pendingQuestBranch,
        // W-INPUT：@人名胶囊——仅限本条有效的 targetHint，提交即焚不粘连
        activeTarget: opts.targetHint || activeTarget,
        activeGroundItem,
        talkTarget: opts.targetHint || talkTarget,
        nsfwOn, effectiveSpecialNow,
      },
      // WO-06：12 个跨层 ref 已清退，只剩调度/路由类 hook 私有 ref
      refs: { autoTravelRef, intentRouterRef },
      io: {
        addLog, setInput, setCmdHistory, setHistIdx, setLoading, setWaitSecs,
        waitTimerRef, setInv, setRoom, setFlags, setVarTree, setGambleNegotiation, setCompanionState, setClaimedMilestones,
        setChar, setDao, setExp, setPot, setSkills, setMapData, setTime,
        setPendingQuestBranch, setConvo, setLog, jotNote, noteAction,
        changePendingTalks, setCommandPhase, onTurnsInvalidated,
        getGameState: () => gameStore.getState(),
        gameActions, subscribeGameReplaced,
        applyLocal, stopAutoTravel, showOuterNoExitNotice,
        resolveInnerBlockedSummary, prerunSquares,
        traceStep,
        lookInBackground: (cmd) => lookInBackground(cmd, { addLog, setTime, setConvo, setLog, noteAction }),
        startRoadResolution: (payload) => startRoadResolution(payload),
        // WO-06：赌石谈价语境 / 当日原料 走 store 与模块状态，经函数注入、engine 不碰 ref
        getGambleSession: () => sessionUiStore.getState().gambleSession,
        setGambleSession,
        appendDayMaterial,
      },
    };

    // 事务快照在 resolveIntent 前捕（#776 Review F1/F2）：喂肉/邀伴等叙事前结算
    // 就发生在 resolveIntent 段落——快照必须比它们早，空输出判败回滚才盖得住。
    const preSnapshot = captureSnapshot(() => gameStore.getState());

    // ── 第一段：意图识别 + 前置裁决（本地命令/META/路由/移动/采集）──
    const resolved = await resolveIntent(cmd, env);
    if (isStale()) return;
    // proceed:false 多为本地瞬时动作（内层移动/本地命令）——状态已落且属成功，
    // 撤销点 install 进槽（与 deferred 前旧口径一致）；纯拒止无账可撤，装点亦无害。
    if (!resolved.proceed) { undoHandle?.install?.({ replayable: false }); summary = resolved.summary; return; }
    const { isTalk, isSettle } = resolved.plan;
    if (resolved.plan.lookedNpc) applyLocal(lookNpc(gameStore.getState(), resolved.plan.lookedNpc), "npc.lookNpc");

    // 复合句里点到名的「看X」段：行动回合照常跑，同轮插系统端详卡+后台
    // 补写（免费，同 lookNpcInBackground 路径），不写进行动配额。
    for (const npc of resolved.plan.lookNpcs || []) {
      applyResult(runtimeCtx(), lookNpc(gameStore.getState(), npc));
      lookNpcInBackground(npc, [], { addLog, setTime, setConvo, setLog, noteAction, advanceTime: false });
    }

    // loading 态 + 计时器：在第一个 await（下方 recall/knowledge）之前启动——
    // 内层移动已在 resolveIntent 内 early return（不进 loading），这里之后才
    // 真正要调 AI，且在第一个 await 之前，不破并发锁。
    if (isTalk) changePendingTalks(1); else setLoading(true);
    setWaitSecs(0); if (waitTimerRef.current) clearInterval(waitTimerRef.current);
    waitTimerRef.current = setInterval(() => setWaitSecs(s => s + 1), 1000);

    // ── 第二~四段：软结算 → 叙事 → 落盘（playTurn 内部编排）──
    const turnCtx = createTurnContext({ plan: resolved.plan, env });
    turnCtx.preSnapshot = preSnapshot;
    result = await playTurn(turnCtx, cmd, opts);
    // 成败定夺撤销点：ok 且非无动作拒决才 install 进槽；失败/stale/turnRefused discard——上一格原样保留。
    if (result?.ok && !result?.stale && !result?.turnRefused) undoHandle?.install?.();
    else undoHandle?.discard?.();
    if (result.stale) return;
    if (result?.turnRefused) {
      if (isTalk) changePendingTalks(-1); else setLoading(false);
      if (waitTimerRef.current) { clearInterval(waitTimerRef.current); waitTimerRef.current = null; }
      setWaitSecs(0);
      return { ok: true, stale: false, narrated: false, turnRefused: true };
    }
    // 路遇可行之事只在底栏按钮条出（带检定属性与成功率），正文不再重印一遍。
    if (!result.ok) {
      // 主栏只落一句话（同因连续失败合并计数）；分类、建议与脱敏后的原文进全流程追踪，
      // 卷宗按 tid 取出来展开看。状态已整体回滚，这一点由「本轮未计入」交代。
      const pe = presentError(result.error, { apiKey: apiCfg?.apiKey });
      traceStep(_trace, "状态写回", "fail", `异常回滚：${pe.title}`, "domain", { errorKind: pe.kind, retryable: pe.retryable, errorDetail: pe.detail, hint: pe.hint });
      addTurnError(turnErrorEntry(pe));
    }
    consumeDuelRequest(result, { opts, isStale, isTalk, interactMode: effMode, setActiveTarget, setDuelPending, trace: _trace });
    // WO-16F-F2c 交互意向消费：duel/trade 在叙事完成、事务落盘且未 stale 后才接
    // 交互入口——复用 intentRouter 既有 runDeferred 闭包（duel→handleNpcDuel/
    // openDuelAfterNarration，trade→handleNpcTrade/setTradingShop），不重穿一份。
    // result 不 ok（回滚）绝不消费；消费前再查 stale。
    if (result.ok && !result.stale && !isStale()) {
      const deferredIntents = result.turn?.deferredIntents;
      if (Array.isArray(deferredIntents) && deferredIntents.length) {
        const KIND_MAP = { duel: ACTION_KINDS.DUEL, trade: ACTION_KINDS.BUY };
        // 一回合只发起一场交互：切磋确认/商店货架都是单例 UI——同 tick 连开两场
        // 后开的顶掉先开的，先受理的那场从此够不着。按输入顺序只接第一场，
        // 其余系统句明示「一场方休」，正文意向口径不受影响。
        const [first, ...rest] = deferredIntents;
        const kind = KIND_MAP[first.kind];
        if (kind && !isStale()) {
          try {
            intentRouterRef.current?.runDeferred?.({ kind, target: first.target, text: first.text || "" }, true, { skipCaptureUndo: true });
          } catch (deferredError) {
            traceStep(_trace, "交互意向", "fail", `${first.kind}→${first.target} 接入口异常：${deferredError?.message || deferredError}`);
          }
        }
        for (const skipped of rest) {
          addLog([{ t: "sys", text: `  一场方休——与${skipped.target}的${skipped.kind === "duel" ? "切磋" : "交易"}且等下回。` }]);
          traceStep(_trace, "交互意向", "skip", `${skipped.kind}→${skipped.target} 同回合已有交互，留待下回`);
        }
      }
    }
    noteAction(isSettle ? "settle" : isTalk ? "talk" : "action");
    // 随行同伴随机插话（评价玩家活动）：概率触发、AI 现写（无 API 兜底句），记日志 + 进记忆
    if (result.ok && !isStale()) {
      const cur = gameStore.getState();
      // V7b 上下文补入：说书正文末尾 120 字、关键数值变化（气血/银两/得失物）、当前场景对象
      const deltas = (result.turn?.mvuCommands || [])
        .filter((m) => /气血|银两|物品|铜钱/.test(String(m?.path || m?.key || "")))
        .slice(0, 4)
        .map((m) => `${m.path || m.key}${m.op === "inc" ? (m.value > 0 ? "+" : "") + m.value : ""}`)
        .join("，");
      const sceneObjs = (cur.room?.objects || cur.room?.items || []).map((o) => o?.name || o).filter(Boolean).slice(0, 6).join("、");
      // Review 修：undo 代数护栏之外补存档 epoch——读档/开新档后旧局的 bonds/心账不得写进新档。
      const chatterEpoch = getGameEpoch();
      companionChatterTick({
        companionState: cur.companionState, roomName: cur.room?.name, state: cur,
        activity: {
          text: cmd, intent: resolved.plan?.intent?.code,
          narrative: String(result.turn?.narrativeText || "").slice(-120),
          deltas: deltas || "", scene: sceneObjs || "",
        },
        ask: askStoryteller,
      }).then((c) => {
        if (!c || isStale() || isGameEpochStale(chatterEpoch)) return;
        // 战后四段第④段：切磋进行中回包的搭话先压住，收尾落完再放（postDuelQueue.js）
        const later = (fn) => afterDuel(() => { if (!isGameEpochStale(chatterEpoch)) fn(); });
        if (c.duo) {
          // V7c 双人互怼。带状态账（bonds/心账/携物转移）时整包——台词+记账+状态——
          // 回合在飞一起挂尾巴（Review 实证：只挂账不挂词，关页备份会存下台词丢账，
          // 读档永久对不上）；纯嘴皮子无账可落，随时照写不进尾巴。
          const hasOutcome = c.outcome && (c.outcome.bondDelta || c.outcome.ledgerNote || c.outcome.transfer);
          const writeLines = () => {
            // 「」只装人话：兽形、机括同伴与括起来的动作落成叙述（chatterLogText）
            addLog(c.lines.map((l) => ({ t: "desc", text: `  ${chatterLogText(displayNameOf(gameStore.getState().companionState, l.speaker), l.text, l.voice)}` })));
            for (const l of c.lines) jotNote({ text: chatterNoteText(l.speaker, l.text, l.voice), owner: [l.speaker] });
          };
          if (!hasOutcome) { later(writeLines); return; }
          const applyOutcome = () => {
            writeLines();
            const live = gameStore.getState();
            const res = applyDuoOutcome(live.companionState, live.varTree || {}, c.speakers[0], c.speakers[1], c.outcome, { time: live.time, place: cur.room?.name, aKey: c.keys?.[0] || "", bKey: c.keys?.[1] || "" });
            commitCompanionDuoOutcome({ companionState: res.companionState, varTree: res.varTree });
            if (res.transferRejected) addLog([{ t: "sys", text: `  ${res.transferRejected}` }]);
            if (res.transferApplied) addLog([{ t: "desc", text: `  ${res.transferApplied.from}把「${res.transferApplied.itemName}」塞给了${res.transferApplied.to}。` }]);
          };
          if (turnsInFlight > 0) duoOutcomeTail.push({ epoch: chatterEpoch, apply: applyOutcome });
          else later(applyOutcome);
          return;
        }
        later(() => {
          addLog([{ t: "desc", text: `  ${chatterLogText(displayNameOf(gameStore.getState().companionState, c.speaker), c.line, c.voice)}` }]);
          jotNote({ text: chatterNoteText(c.speaker, c.line, c.voice), owner: [c.speaker] });
        });
      }).catch(() => {});
    }
    if (isTalk) changePendingTalks(-1); else setLoading(false);
    if (waitTimerRef.current) { clearInterval(waitTimerRef.current); waitTimerRef.current = null; }
    setWaitSecs(0);
    // 成败回执：任务面板凭它决定叙事落地后才推进发奖——天机暂阻时
    // ok=false（状态已整体回滚），任务旗/奖励不得先行（剧情文字永久丢失的实证）。
    return { ok: !!result?.ok, stale: !!result?.stale, narrated: !!(result?.turn?.narrativeText || "").trim() };
    } catch (error) {
      undoHandle?.discard?.();
      if (_trace.totalMs == null && !isStale()) turnMonitor.transition(_trace, PHASE.ERROR, String(error));
      throw error;
    } finally {
      undoHandle?.release?.();
      turnsInFlight = Math.max(0, turnsInFlight - 1);
      flushDuoOutcomeTail();
      await Promise.resolve();
      clearActiveTraceId(_trace.id);
      if (isStale() && _trace.totalMs == null) turnMonitor.transition(_trace, PHASE.DISCARDED, "收到过期结果");
      else turnMonitor.finish(_trace, summary);
    }
  }, [loading, gm, apiCfg, interactMode, activeTarget, activeGroundItem, talkTarget, pendingTalks, pendingQuestBranch, nsfwOn, effectiveSpecialNow, addLog, talkToNarrator, changePendingTalks, captureUndo, setInput, setCmdHistory, setHistIdx, setLoading, setWaitSecs, waitTimerRef, lastMoveRef, talkBusyRef, turnGenerationRef, autoTravelRef, intentRouterRef, setActiveTarget, setDuelPending, setGambleNegotiation, setPendingQuestBranch, setVarTree, jotNote, noteAction, prerunSquares, dispatchCommand, setCommandPhase, clearRouteQueue, onTurnsInvalidated]);
  actRef.current = act;
  const featureCtx = useMemo(() => ({
    addLog,
    jotNote,
    gameActions,
    setVarTree,
    act,
    settleInBackground: (cmd, opts) => settleInBackground(cmd, opts, {
      addLog, setTime, setConvo, setVarTree, setLog, jotNote, noteAction,
    }),
    lookNpcInBackground: (npc, extraReplies) => lookNpcInBackground(npc, extraReplies, {
      addLog, setTime, setConvo, setLog, noteAction,
    }),
    applySquareOps,
  }), [addLog, jotNote, setVarTree, act, noteAction]);
  registerRuntime({ ...featureCtx, captureUndo }); // 模块级 runtime 注册：hook 可经 gameRuntime.featureCtx() 取，不再收 featureCtxRef

  return { act };
}
