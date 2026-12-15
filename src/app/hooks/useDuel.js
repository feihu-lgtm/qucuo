import { useCallback, useEffect } from "react";
import { featureCtx } from "../runtime/gameRuntime.js";
import { gameActions, gameStore, getGameEpoch, isGameEpochStale } from "../../store/gameStore.js";
import { midnightDuelSettle, paomaBonusDuelOffer, recordWubiFinal, settlePaomaBonusDuel } from "../../features/festival/logic.js";
import { buildQuestFoe } from "../../features/quest/combatChoice.js";
import { applyResult } from "../../features/run.js";
import { lookNpc, recognizeNpc, settleNpcDuel } from "../../features/npc/logic.js";
import { isNpcLooked } from "../../domain/rules/npc/npcAwareness.js";
import { isNpcAngry } from "../../domain/rules/combat/stealSystem.js";
import { ensureNpcCombatData } from "../../domain/rules/npc/npcGeneration.js";
import { NOTE_SOURCE, VIA } from "../../domain/rules/memory/note.js";
import { battleResultLine, buildDuelNarrationPrompt, duelFactLogs, duelNarrationSlots, parseDuelNarration, phraseNarration, DUEL_END_SLOT, DUEL_LOOT_SLOT, DUEL_RESULT_SLOT } from "../../domain/rules/combat/duelBrief.js";
import { vitalityTier } from "../../domain/rules/combat/vitalityScale.js";
import { fightKindOf } from "../../features/npc/settleDuel.js";
import { duelSpoilsAllowed } from "../../domain/rules/combat/duelSpoils.js";
import { backfillInBackground, insertWhenIdle, newBackfillKey } from "../../engine/ports/backfill.js";
import { askStoryteller, hasApiKey } from "../../engine/ports/storyteller.js";
import { createTurnStaleCheck } from "./useUndo.js";
import { setFactSummary } from "../../domain/rules/prompt/knowledge.js";
import { useNemesisEpithet } from "./useNemesisEpithet.js";
import { humanizedAllyPersonas, ownTeamSparBlock } from "../../domain/rules/companion/companion.js";
import {
  activeCrimeById, activeCrimeOf, borrowMarkResult, borrowPersuadeSpec, closeCrime, CRIME_CHOICES, crimeScene, settleAftermath,
  parleyFailedResult, parleyTerms, proxyBout, rollBorrow, rollParley,
} from "../../domain/rules/livingWorld/streetCrime.js";
import { setActivePersuasion, setInputCapsule } from "../../store/sessionUiStore.js";
import { narrateCrimeInBackground } from "./crimeNarration.js";
import { narrateBeat } from "./narrativeBeat.js";
import { agendaButtons, agendaScene, completeSparAgenda, settleAgenda, sparAgendaStillOpen } from "../../domain/rules/letters/rendezvousAgenda.js";
import { FAREWELL, LINGER_OPTIONS, settleParting } from "../../domain/rules/letters/rendezvousParting.js";
import { flushAfterDuel } from "./postDuelQueue.js";

export function consumeDuelRequest(result, {
  opts = {}, isStale, isTalk, interactMode, recognize,
  setActiveTarget, setDuelPending, trace,
}) {
  const npc = result?.duelRequest;
  if (!result?.ok || result.stale || (typeof isStale === "function" && isStale())
    || isTalk || interactMode === "talk" || interactMode === "whisper"
    || opts.settle || opts.settleKind === "duel_invite" || !npc?.name) return false;
  if (recognize) recognize(npc);
  else applyResult(featureCtx(), recognizeNpc(gameStore.getState(), npc), { turn: trace, feature: "npc.duel" });
  setActiveTarget(npc.name);
  setDuelPending(npc);
  return true;
}

// 邀战只出一行系统提示（三五十字），不再整轮请 AI 写，点完立刻弹出切磋确认。
// 气头上（pissed）不可能是心平气和地点头应下——按用户定案走「挑衅，他正在气头上，打将过来」方向。
export function duelInviteLine(npc, { angry = false } = {}) {
  if (angry) {
    return `  你一句挑衅，${npc.name}正在气头上，哪里还按捺得住——喝骂一声，起身便打将过来！`;
  }
  return `  你向${npc.name}抱拳邀战。${npc.name}略一打量，点头应下，拉开了架势。`;
}

export async function openDuelAfterNarration({ addLog, setDuelPending, isStale }, npc) {
  addLog([{ t: "sys", text: duelInviteLine(npc, { angry: isNpcAngry(gameStore.getState().varTree, npc?.name) }) }]);
  if (isStale()) return false;
  setDuelPending(npc);
  return true;
}

// 后台补写描写：不占回合、不排队，玩家可以接着打下一场。
// 没配 API 或 AI 失败时用短语池拼句兜底；返回 "ai" / "phrase" / false。
// factId 给了就让战报同一次调用顺带写事实摘要（替代单独一次「事实摘要」调用）；
// 战报失败或被回滚作废时不写，事实保留注册时的结构化兜底摘要。
export async function narrateDuelInBackground(key, rounds, { outcomeText, place, aftermath, factId, lootFacts, lethal = false, fightKind, personas = [], resultFact = "" }, {
  ask = askStoryteller, canAsk = hasApiKey, setLog = gameActions.setLog, retryMs, isStale,
  saveSummary = (id, text) => gameActions.setVarTreeState((prev) => setFactSummary(prev, id, text)),
} = {}) {
  const epoch = getGameEpoch();
  const stale = () => Boolean(isStale?.()) || isGameEpochStale(epoch);
  if (stale()) return false;
  const { sys, user } = buildDuelNarrationPrompt(rounds, { outcomeText, place, aftermath, summary: !!factId, lootFacts, lethal, fightKind, personas, resultFact });
  const roundCount = Array.isArray(rounds) ? rounds.length : 0;
  let summary = "";
  const viaAi = await backfillInBackground(key, {
    canAsk,
    isStale: stale,
    setLog,
    // BATTLE-1：战报要写得有画面，温度在全局设置上调高一档（各厂商上限内钳制，见 storyteller.warmTemperature）
    ask: () => ask(sys, user, { callLabel: lethal ? "生死战报" : "切磋战报", maxTokens: 2000, warmth: 0.2 }),
    parse: (text) => {
      const narration = parseDuelNarration(text, roundCount);
      summary = narration?.summary || "";
      return duelNarrationSlots(narration);
    },
    retryMs,
  });
  if (stale()) return false;
  if (viaAi) {
    if (factId && summary) saveSummary(factId, summary);
    return "ai";
  }
  const lines = duelNarrationSlots(phraseNarration(rounds));
  if (!lines) return false;
  return (await insertWhenIdle(key, lines, { setLog, isStale: stale, retryMs })) && "phrase";
}

export function useForcedDuelNpc({ forcedDuelNpc, setDuelingNpc, setForcedDuelNpc }) {
  useEffect(() => {
    if (forcedDuelNpc) {
      // B16：伏击/积怒寻仇等强制开战一律敌对——在汇入口给决斗实例盖 forcedHostile 戳。
      // 戳只活在 duelingNpc 这份展开复制上，房间里的 npc 本体不受影响，
      // 事后从菜单再找他切磋仍是点到为止的友好局。
      setDuelingNpc({ ...forcedDuelNpc, forcedHostile: true });
      setForcedDuelNpc(null);
    }
  }, [forcedDuelNpc]);
}

export function useDuel({
  act, addLog, duelPending, setActiveTarget, setDuelPending, setDuelingNpc,
  duelingNpc, pendingQuestBranch, noteAction, jotNote, aiSummarizeFact, setPendingQuestBranch,
  captureUndo, turnGenerationRef, narrator, interactMode, apiCfg,
}) {
  const { maybeGrantEpithets } = useNemesisEpithet({ apiCfg });
  // WO-16F-F2c：skipCaptureUndo 可选——判官链叙事后接续的交互是同一玩家回合的
  // 后续，不是新动作，绝不能覆盖本回合开头的撤销检查点；按钮老路默认照旧捕获。
  // V3：autoProceedAfterLook——队列/判官链接续路径下未端详目标只做纯状态落账+
  // 简短系统提示，不再 act("look ...") 跑一整轮说书（多扣 1-2 时辰且中断流程），
  // 随后直接 recognize+拉起切磋确认。skipCaptureUndo=true 即队列接续路径默认开启。
  const handleNpcDuel = useCallback((npc, { skipCaptureUndo = false, lethal: lethalOpt = false, autoProceedAfterLook = false, abetCrimeId = null, abetAlly = null, agendaId = null, tempAllies = null, crimeHelper = "" } = {}) => applyResult(featureCtx(), async () => {
    const isStale = createTurnStaleCheck(turnGenerationRef);
    // BATTLE-1：对正在行凶的人出手就是见义勇为——一律生死相搏，可以下杀手
    // BATTLE-2 助纣为虐：对受害者出手，行凶者站到你这边二打一，同样生死相搏
    const abetCrime = abetCrimeId ? activeCrimeById(gameStore.getState(), abetCrimeId) : null;
    const crime = abetCrime || activeCrimeOf(gameStore.getState(), npc.name);
    const lethal = lethalOpt || !!crime;
    // B02：自己人不切磋——菜单侧已置灰并给原因，打字路径绕过菜单，在汇入口处
    // 同一把尺再拦一次：只出提示，不落账、不开打。
    const sparBlock = lethal ? null : ownTeamSparBlock(gameStore.getState(), npc);
    if (sparBlock) {
      addLog([{ t: "sys", text: `  ${sparBlock}` }]);
      return;
    }
    if (!skipCaptureUndo) captureUndo();
    const autoProceed = autoProceedAfterLook || skipCaptureUndo;
    // 没端详过的人不能上来就打——先替他做「细看」这一步，看清楚了
    // 再点一次切磋才真的邀战。
    if (!isNpcLooked(gameStore.getState().varTree, npc.name)) {
      const look = lookNpc(gameStore.getState(), npc);
      applyResult(featureCtx(), look);
      setActiveTarget(npc.name);
      // 5.20：提示行跟在「> 看 某某」之后，不抢在指令前面
      const lookLogs = [...(look.extraReplies || []), { t: "sys", text: `  你还没细看过${npc.name}，先端详一番；再点一次切磋才真的邀战。` }];
      if (autoProceed) {
        // V3：队列接续路径静默端详后直接邀战——端详结果落日志，不跑说书回合不中断。
        addLog(lookLogs);
      } else {
        // 正在私聊/耳语里时 act 会把 look 当成对那个人说的话——端详已经记账了，
        // 描写就免了，直接把细看结果落日志。
        if (interactMode === "talk" || interactMode === "whisper") {
          addLog(lookLogs);
          return;
        }
        // 与人物面板「看」同一条免费端详路：专用端详提示词按人名写这个人。旧路 act("look <id>") 把内部编号
        // 喂给说书人，模型认不出编号就顺着上一幕写了别人（荆棘写成元朵朵，实测 12-11），还白扣一整轮。
        const ctx = featureCtx();
        if (ctx?.lookNpcInBackground) { ctx.lookNpcInBackground(npc, lookLogs); return; }
        await act(`看 ${npc.name}`, lookLogs, { keepUndo: true, inspect: true, displayCmd: `看 ${npc.name}` });
        return;
      }
    }
    applyResult(featureCtx(), recognizeNpc(gameStore.getState(), npc));
    setActiveTarget(npc.name);
    // WO-23C2d：生死战 lethal 意图沿 duelPending 对象传递——
    // 展开复制不污染原 npc 对象，普通切磋 lethal 恒 false 零串场。
    const crimeTag = crime ? {
      crimeId: crime.id,
      crimeRole: abetCrime ? CRIME_CHOICES.ABET : CRIME_CHOICES.BRAVE,
      ...(abetCrime && abetAlly ? { abetAlly: ensureNpcCombatData(abetAlly) } : {}),
      // 借刀·与他同去：说动的旁人作临时随从上阵（不听调遣）
      ...(tempAllies?.length ? { tempAllies: tempAllies.map((a) => ({ ...ensureNpcCombatData(a), tempAlly: true })), crimeHelper } : {}),
    } : {};
    // 赴约切磋的约会 id 随 duelPending 走，打完才落「赴了这一约」
    await openDuelAfterNarration({ addLog, setDuelPending, isStale }, lethal ? { ...npc, lethal: true, ...crimeTag } : agendaId ? { ...npc, agendaId } : npc);
  }, { feature: "npc.duel" }), [act, addLog, captureUndo, interactMode, setActiveTarget, setDuelPending, turnGenerationRef]);

  const confirmDuel = useCallback(() => applyResult(featureCtx(), () => {
    if (!duelPending) return;
    // 赴约切磋：这一约已推辞或已了结，就不再开这一场（Devin Review）
    if (duelPending.agendaId && !sparAgendaStillOpen(gameStore.getState(), duelPending.agendaId)) {
      addLog([{ t: "sys", text: `  这一约已经作罢，${duelPending.name}收起了架势。` }]);
      setDuelPending(null);
      return;
    }
    setDuelingNpc(duelPending);
    setDuelPending(null);
  }, { feature: "duel.confirm" }), [duelPending, addLog]);

  const cancelDuel = useCallback(() => applyResult(featureCtx(), () => {
    if (!duelPending) return;
    // 说和不成后对方已亮出兵刃：取消迎战不是回到四路菜单，而是按「说和不成又退开」收场
    const failedCrime = duelPending.crimeId ? activeCrimeById(gameStore.getState(), duelPending.crimeId) : null;
    if (failedCrime?.parley === "failed") {
      setDuelPending(null);
      const closed = closeCrime(gameStore.getState(), failedCrime, { outcome: "parley_backdown" });
      applyResult(featureCtx(), closed);
      narrateCrimeInBackground(closed.crimeNarration, { apiCfg: apiCfg || null });
      return;
    }
    addLog([{ t: "sys", text: `  你收起架势，这场切磋作罢，${duelPending.name}也顺势松了口气。` }]);
    setDuelPending(null);
  }, { feature: "duel.cancel" }), [duelPending, addLog, apiCfg]);

  const duelFinishHandler = useCallback((outcome, loot, battleLog, grownMoveset, usedItems, remainingHp, dodgeStolenItems) => applyResult(featureCtx(), () => {
    const finishedNpc = duelingNpc;
    const result = settleNpcDuel(gameStore.getState(), finishedNpc, {
      outcome,
      lethal: !!finishedNpc?.lethal,
      loot,
      battleLog,
      reportFollows: true,
      grownMoveset,
      usedItems,
      remainingHp,
      dodgeStolenItems,
      pendingQuestBranch,
      createRespawnNpc: ensureNpcCombatData,
    });
    const questBranch = pendingQuestBranch?.mode === "combat" && finishedNpc?.questBranchFlag === pendingQuestBranch.flag
      ? pendingQuestBranch : null;
    if (questBranch) {
      setPendingQuestBranch(null);
      // PAOMA-4a：比武决赛胜负补记赛绩（联赛读方）。
      if (questBranch.flag === "paoma_wubi_win") {
        const fin = recordWubiFinal(gameStore.getState(), outcome === "win");
        if (fin.changes.varTree) applyResult(featureCtx(), fin);
      }
      // #752 U11：子夜护会战斗胜负落土司权威账——胜 +20 / 负 −25，夹 0..100，当届防重。
      if (String(questBranch.flag || "").startsWith("paoma_ziye_") && questBranch.flag !== "paoma_ziye_yield") {
        // 判空（Review 末修）：当届已记时返 null——同届第二场决斗跳过落账不抛错。
        const out = midnightDuelSettle(gameStore.getState(), questBranch.flag, outcome === "win", questBranch.questId);
        if (out) applyResult(featureCtx(), out);
      }
    }
    // 比武加赛（设计稿 3.3）：正赛夺魁且土司权威够 → 抽一教头真打一场，每届一场。
    // 加赛旗在开场即落（防连点/刷奖）；对手走 buildQuestFoe 同链，按钮不绕过真打。
    let bonusNpc = null;
    if (questBranch?.flag === "paoma_wubi_win" && outcome === "win") {
      const offer = paomaBonusDuelOffer(gameStore.getState());
      if (offer) {
        applyResult(featureCtx(), {
          changes: { flags: [...(gameStore.getState().flags || []), offer.flag] },
          logs: [{ t: "sys", text: `  【加赛】对手：${offer.trainer.combatNpc.name}。` }],
        });
        bonusNpc = {
          ...buildQuestFoe({ flag: `paoma_bonus_${offer.trainer.key}`, combatNpc: offer.trainer.combatNpc }),
          paomaBonusKey: offer.trainer.key,
        };
      }
    }
    noteAction("duel");
    // 加赛另起一场：主擂台先卸载（null），下一拍再开新擂——同帧换人复用挂载中的
    // DuelScreen，其内部仍是上场已结算状态，再点关闭会拿旧战报二次结算、未打先发奖（Review 实证）。
    setDuelingNpc(null);
    if (bonusNpc) {
      const epoch = getGameEpoch();
      setTimeout(() => {
        if (!isGameEpochStale(epoch)) setDuelingNpc(bonusNpc);
      }, 0);
    }
    // WO-23C1：结算前后宿敌谱快照——首次入谱/tier 晋升且 epithet 空者
    // 后台排一次 AI 赐号（系统定何时赐，AI 只起名；失败静默不阻塞）。
    const rosterBefore = gameStore.getState().varTree?.世界?.宿敌谱 || {};
    if (finishedNpc) {
      // 时序对齐：切磋开场 → 逐回合战报/结局 → 战斗结算/掉落卡。
      // 之前先 applyResult 整包落结算再追加 duelFactLogs，导致战报飞到奖励和 LootCard 下方。
      const key = newBackfillKey("duel");
      const factLines = duelFactLogs(result.reportRounds, key, result.outcomeText, { lethal: !!finishedNpc?.lethal });
      const settleLogs = Array.isArray(result.logs) ? result.logs : [];
      const hasDuelHeader = settleLogs.length > 0 && /── 与.+(切磋|恶战|生死相搏) ──/.test(settleLogs[0]?.text || "");
      // 战果单独成段，压在整场最后：胜负、你的气血、银两与掉落（普通切磋不论彩头）
      const spoils = duelSpoilsAllowed(gameStore.getState(), finishedNpc, { lethal: !!finishedNpc?.lethal }) ? {
        money: loot?.droppedMoney || 0,
        items: [loot?.droppedItem, ...(loot?.guaranteedLoot || [])].filter(Boolean).map((it) => it.name).concat((result.grantedLoot || []).map((it) => it.name)),
      } : null;
      const fightKind = fightKindOf(finishedNpc, { lethal: !!finishedNpc?.lethal });
      const resultLine = { ...battleResultLine({ outcome, foeName: finishedNpc.name, fightKind, remainingHp, spoils }), fillKey: key, fillSlot: DUEL_RESULT_SLOT };
      // 战果喂说书人去数字：胜负 + 你的体态档位 + 缴获名目（银两数额可写）
      const vit = Array.isArray(remainingHp) ? vitalityTier(remainingHp[0], remainingHp[1], { isPlayer: true, fightKind }).tag : "";
      const resultFact = `${outcome === "win" ? "你胜" : outcome === "lose" ? "你败" : "未分胜负"}${vit ? `，你此刻${vit}` : ""}${spoils && outcome === "win" ? `，${[spoils.money > 0 ? `缴获银两${spoils.money}两` : "", ...(spoils.items || []).map((n) => `「${n}」`)].filter(Boolean).join("、") || "对方身上没搜出什么"}` : ""}`;
      const persona = `${finishedNpc.name}：${(finishedNpc.look || [finishedNpc.title, finishedNpc.brief].filter(Boolean).join("，")).slice(0, 25)}`;
      // 战后四段铁序：① 战斗结算（逐回合事实、结局事实行、结算账卡、【战果】）→ ② 正文回填（结局描写、战果叙事，
      // 两槽都锚在【战果】行之后按序插回）→ ③ 市井恶行收场（下方 closeCrime，其描写锚在自己的标头下）→
      // ④ 同伴旁观搭话（回合后追加在末尾）。结局事实行不再挂回填槽，免得结局描写落到结算账卡之前。
      // 结局事实行剥掉回填键（它不再等描写）；【战果】行保留自身的 result 槽再挂多槽——两行都不能是
      // 「有 fillKey、无 fillSlot」的形状，否则会被日志流当成同一条流式占位、撞同一个渲染键（Review：结局重复渲染）
      const roundFacts = factLines.filter((entry) => entry.fillSlot !== DUEL_END_SLOT);
      const endFact = factLines.find((entry) => entry.fillSlot === DUEL_END_SLOT);
      const settledEnd = endFact ? [(({ fillKey: _k, fillSlot: _s, ...rest }) => rest)(endFact)] : [];
      const anchoredResult = { ...resultLine, fillSlots: [DUEL_END_SLOT, DUEL_RESULT_SLOT] };
      const orderedLogs = hasDuelHeader
        ? [settleLogs[0], ...roundFacts, ...settledEnd, ...settleLogs.slice(1), anchoredResult]
        : [...roundFacts, ...settledEnd, ...settleLogs, anchoredResult];
      // B17：末条战利品账行挂回填槽——交接白描与逐回合战报同批 AI 产出，
      // 原位插其下并随 settleId 落进同一张结算卡（无 AI/兜底短语时无白描，卡照出）。
      for (const entry of orderedLogs) {
        if (entry?.lootSlot) { entry.fillKey = key; entry.fillSlot = DUEL_LOOT_SLOT; }
      }
      // 与通用结算同一条通路落账：战报 → 结算账卡（历练 +N）→ 化入修为（potAt 压在【战果】行前）→ 【战果】
      applyResult(featureCtx(), { ...result, logs: orderedLogs, potAt: orderedLogs.length - 1 });
      try {
        const rosterAfter = gameStore.getState().varTree?.世界?.宿敌谱 || {};
        maybeGrantEpithets(rosterBefore, rosterAfter);
      } catch { /* 赐号链路异常绝不阻塞结算 */ }
      // BATTLE-2 时序锁：抬头 < 回合 < 结局 < 战果 < 结算 < 恶行收尾——收尾压在战报日志之后
      const crimeNow = finishedNpc.crimeId ? activeCrimeById(gameStore.getState(), finishedNpc.crimeId) : null;
      if (crimeNow) {
        const won = outcome === "win";
        const role = finishedNpc.crimeRole === CRIME_CHOICES.ABET ? "abet" : "brave";
        // BATTLE-3 抽身：见义勇为半途退走按「临阵脱逃」收场
        const closeAs = outcome === "withdraw" && role === "brave" ? "brave_withdraw" : `${role}_${won ? "win" : "lose"}`;
        const closed = closeCrime(gameStore.getState(), crimeNow, { outcome: closeAs, helper: finishedNpc.crimeHelper || "" });
        applyResult(featureCtx(), closed);
        narrateCrimeInBackground(closed.crimeNarration, { apiCfg: apiCfg || null });
      }
      if (finishedNpc.agendaId) {
        const sparDone = completeSparAgenda(gameStore.getState(), finishedNpc.agendaId, outcome);
        if (sparDone) applyResult(featureCtx(), sparDone);
      }
      // ④ 同伴旁观搭话：切磋期间回包压住的，等 ①②③ 的日志与锚点都落定后再放出
      flushAfterDuel();
      // 任务分支战斗打赢后，aftermath（任务数据登记的收尾梗概）交给叙事段写成
      // 结局段——玩家不只看到战况，还看到这件事怎么作结、怎么回归
      //（小牧童：牦牛认人、牵牛回寨、阿索分糌粑）。
      narrateDuelInBackground(key, result.reportRounds, {
        outcomeText: result.outcomeText,
        factId: result.factId,
        lootFacts: (loot || result.grantedLoot?.length) ? {
          items: [
            ...(loot ? [loot.droppedItem, ...(loot.guaranteedLoot || [])].filter(Boolean).map((it) => ({ name: it.name, quality: it.quality })) : []),
            ...(result.grantedLoot || []),
          ],
          money: loot?.droppedMoney || 0,
        } : null,
        place: [gameStore.getState().room?.name, gameStore.getState().innerRoomName].filter(Boolean).join("·"),
        lethal: !!finishedNpc?.lethal,
        fightKind,
        personas: [persona, ...humanizedAllyPersonas(gameStore.getState().companionState, gameStore.getState().flags, finishedNpc)],
        resultFact,
        aftermath: questBranch && (outcome === "win" || questBranch.loseFlag)
          ? (outcome === "win"
            ? questBranch.aftermath
            : (questBranch.loseAftermath || questBranch.aftermath))
            || `这场打斗是「${questBranch.title}」的一环，写清这件事如何作结、主角如何回归。`
          : "",
      }, {
        ...narrator,
        // 走绑定版 setVarTree，让 varTreeRef 同步，免得下次写 varTree 用旧引用把摘要冲掉
        saveSummary: (id, text) => featureCtx().setVarTree((prev) => setFactSummary(prev, id, text)),
      });
      jotNote({
        text: result.recapNote,
        owner: [{ name: finishedNpc.name, via: VIA.FIRSTHAND }],
        source: NOTE_SOURCE.DUMB,
      });
      // 加赛收尾：打赢发对应势力声誉+奖品入包，打输零落账。旗未落（绕过路径）不发。
      if (finishedNpc?.paomaBonusKey) {
        const bonusOut = settlePaomaBonusDuel(gameStore.getState(), finishedNpc.paomaBonusKey, outcome);
        if (Object.keys(bonusOut.changes || {}).length || bonusOut.logs?.length) {
          applyResult(featureCtx(), { changes: bonusOut.changes, logs: bonusOut.logs });
        }
      }
      return;
    }
    applyResult(featureCtx(), result);
    try {
      const rosterAfter = gameStore.getState().varTree?.世界?.宿敌谱 || {};
      maybeGrantEpithets(rosterBefore, rosterAfter);
    } catch { /* 赐号链路异常绝不阻塞结算 */ }
    if (result.factId) aiSummarizeFact(result.factId, result.cue);
  }, { feature: "duel.finish" }), [duelingNpc, pendingQuestBranch, noteAction, addLog, jotNote, aiSummarizeFact, setDuelingNpc, setPendingQuestBranch, narrator, apiCfg]);

  // BATTLE-2 四路抉择：见义勇为 1v1、交涉（说和掷成算 / 破财消灾）、袖手旁观双方自己打、助纣为虐 2v1。
  const chooseCrime = useCallback((choice, payload = null) => applyResult(featureCtx(), () => {
    // 开打确认框开着时不接抉择条：那一场已经挂起，重入会顶掉交涉前的回滚点
    if (duelPending) return;
    // 借刀事后：道谢、酬谢、攀谈（道谢后 @他 接着说）、作罢；他的回应交说书人现写
    if (String(choice).startsWith("after_")) {
      const kind = { [CRIME_CHOICES.AFTER_PAY]: "pay", [CRIME_CHOICES.AFTER_SKIP]: "skip" }[choice] || "thank";
      const state = gameStore.getState();
      const helper = state.varTree?.世界?.市井恶行?.aftermath?.helper;
      const res = settleAftermath(state, kind);
      if (!res) return;
      if (res.changes) captureUndo();
      const { crimeNarration, ...rest } = res;
      applyResult(featureCtx(), rest);
      if (crimeNarration) narrateCrimeInBackground(crimeNarration, { apiCfg: apiCfg || null });
      if (choice === CRIME_CHOICES.AFTER_TALK && helper) setInputCapsule({ kind: "target", name: helper });
      return;
    }
    const scene = crimeScene(gameStore.getState());
    if (!scene) return;
    // 说和不成之后只认迎战
    if (scene.parleyFailed && choice !== CRIME_CHOICES.BRAVE) return;
    if (choice === CRIME_CHOICES.BRAVE) {
      handleNpcDuel(scene.perpNpc, { lethal: true, autoProceedAfterLook: true });
    } else if (choice === CRIME_CHOICES.ABET) {
      if (scene.canAbet) handleNpcDuel(scene.victimNpc, { lethal: true, autoProceedAfterLook: true, abetCrimeId: scene.active.id, abetAlly: scene.perpNpc });
    } else if (choice === CRIME_CHOICES.STANDBY) {
      const closed = closeCrime(gameStore.getState(), scene.active, { outcome: "standby" });
      applyResult(featureCtx(), closed);
      narrateCrimeInBackground(closed.crimeNarration, { apiCfg: apiCfg || null });
    } else if (choice === CRIME_CHOICES.BORROW || choice === CRIME_CHOICES.BORROW_TALK || choice === CRIME_CHOICES.BORROW_WATCH || choice === CRIME_CHOICES.BORROW_JOIN) {
      // 借刀：请旁人出手。请与说服都不耗时辰；说动了或看他出手，或与他同去
      const cand = (scene.borrow || []).find((c) => c.name === payload?.helper);
      if (!cand) return;
      const state = gameStore.getState();
      const helperNpc = (state.room?.npcs || []).find((n) => n?.name === cand.name) || null;
      if (choice === CRIME_CHOICES.BORROW && cand.status === "untried") {
        captureUndo();
        applyResult(featureCtx(), borrowMarkResult(scene.active, cand.name, rollBorrow(scene.active, cand.name, cand.odds) ? "won" : "failed"));
      } else if (choice === CRIME_CHOICES.BORROW_TALK && cand.status === "failed") {
        captureUndo();
        setActivePersuasion({
          kind: "borrowBlade", questId: "borrowBlade", flag: `${scene.active.id}:${cand.name}`,
          crimeId: scene.active.id, helper: cand.name, persuade: borrowPersuadeSpec(state, scene.active, cand.name),
        });
      } else if (choice === CRIME_CHOICES.BORROW_WATCH && cand.status === "won" && helperNpc) {
        captureUndo();
        const closed = closeCrime(state, scene.active, { outcome: proxyBout(scene.active, { helperNpc, perpNpc: scene.perpNpc }), helper: cand.name });
        applyResult(featureCtx(), closed);
        narrateCrimeInBackground(closed.crimeNarration, { apiCfg: apiCfg || null });
      } else if (choice === CRIME_CHOICES.BORROW_JOIN && cand.status === "won" && helperNpc) {
        handleNpcDuel(scene.perpNpc, { lethal: true, autoProceedAfterLook: true, tempAllies: [helperNpc], crimeHelper: cand.name });
      }
    } else if (choice === CRIME_CHOICES.PARLEY_REASON || choice === CRIME_CHOICES.PARLEY_PAY) {
      // 交涉落地：成算与价钱都由系统定，叙事只照收场事实写
      if (!scene.canParley) return;
      const state = gameStore.getState();
      const terms = parleyTerms(state, scene.active);
      if (choice === CRIME_CHOICES.PARLEY_PAY) {
        if (!terms.affordable) { addLog([{ t: "sys", text: `  你摸了摸钱袋，凑不出${terms.price}两，这条路走不通。` }]); return; }
        captureUndo(); // 回滚点钉在交涉之前：撤销即退钱、恶行重现
        const closed = closeCrime(state, scene.active, { outcome: "parley_pay", price: terms.price });
        applyResult(featureCtx(), closed);
        narrateCrimeInBackground(closed.crimeNarration, { apiCfg: apiCfg || null });
        return;
      }
      captureUndo(); // 说和成败都从这一刻回滚；不成转打时开打路径不再另捕
      if (rollParley(scene.active, terms.odds)) {
        const closed = closeCrime(state, scene.active, { outcome: "parley_reason" });
        applyResult(featureCtx(), closed);
        narrateCrimeInBackground(closed.crimeNarration, { apiCfg: apiCfg || null });
        return;
      }
      applyResult(featureCtx(), parleyFailedResult(scene.active));
      handleNpcDuel(scene.perpNpc, { lethal: true, autoProceedAfterLook: true, skipCaptureUndo: true });
    }
  }, { feature: "crime.choose" }), [handleNpcDuel, apiCfg, addLog, captureUndo, duelPending]);

  // 书信之约见面后的事务表态：结算全在规则层（settleAgenda 一本账），底栏抉择条 via="button"、
  // NPC 交易叠加 via="trade" 走同一个入口。切磋应下另开一场点到为止的切磋；其余表态走公共叙事先行
  // 通道 narrateBeat：预裁 → 主回合「本步已定情节」写戏 → 按最新现场重裁 → 成功才落账，AI 失败零落账。
  const chooseAgenda = useCallback((rdvId, choice, via = "button") => applyResult(featureCtx(), () => {
    // 开打确认框开着时不接事务条（条本身也已收起）：推辞要先在确认框里点「算了」
    if (duelPending) return;
    const scene = agendaScene(gameStore.getState());
    const first = settleAgenda(gameStore.getState(), rdvId, choice, { via });
    if (!scene || !first) return;
    if (first.sparNpc) {
      const { sparNpc, sparAgendaId, narrationPrompt: _np, ...rest } = first;
      // 切磋的开打路径不再另捕回滚点
      captureUndo();
      applyResult(featureCtx(), rest, { feature: "rendezvous.agenda" });
      handleNpcDuel(sparNpc, { autoProceedAfterLook: true, skipCaptureUndo: true, agendaId: sparAgendaId });
      return;
    }
    const npcName = scene.rdv.npcName;
    const cmd = agendaButtons(scene).find((b) => b.key === choice)?.label || "表态";
    narrateBeat({
      addLog,
      captureUndo,
      adjudicate: () => {
        const res = settleAgenda(gameStore.getState(), rdvId, choice, { via });
        if (!res || res.sparNpc) return { changes: {}, logs: [] };
        return res;
      },
      narrate: (pre) => act(`${cmd} ${npcName}`, [], { forcedEvent: pre.narrationPrompt, forcedEventNpc: npcName, keepUndo: true }),
      failText: `  这一拍没能写成，${npcName}那件事仍等你表态。`,
      notYetText: "  这件事眼下办不成——人不在约定处，或已经了结。",
    });
  }, { feature: "rendezvous.agenda" }), [act, addLog, handleNpcDuel, captureUndo, duelPending]);

  // 赴约辞行的表态：告别 / 再留一会（选时长）。与事务表态同走叙事先行通道 narrateBeat：
  // 预裁 → 主回合写这一拍 → 按最新现场重裁 → 成功才落账；AI 失败零落账，辞行条仍在。
  const chooseParting = useCallback((rdvId, choice) => applyResult(featureCtx(), () => {
    if (duelPending) return;
    const first = settleParting(gameStore.getState(), rdvId, choice);
    if (!first) return;
    const npcName = gameStore.getState().varTree?.世界?.约会?.find((r) => r.id === rdvId)?.npcName || "对方";
    const cmd = choice === FAREWELL ? `与${npcName}告别` : `留${npcName}再待${LINGER_OPTIONS.find((o) => o.key === choice)?.label || "一会儿"}`;
    narrateBeat({
      addLog,
      captureUndo,
      adjudicate: () => settleParting(gameStore.getState(), rdvId, choice) || { changes: {}, logs: [] },
      narrate: (pre) => act(cmd, [], { forcedEvent: pre.narrationPrompt, forcedEventNpc: npcName, keepUndo: true }),
      failText: `  这一拍没能写成，${npcName}还在等你回话。`,
      notYetText: "  人已经不在约定处，或这一约已经散了。",
    });
  }, { feature: "rendezvous.parting" }), [act, addLog, captureUndo, duelPending]);

  const resetDuel = useCallback(() => applyResult(featureCtx(), () => {
    setDuelingNpc(null);
    setPendingQuestBranch(null);
  }, { feature: "duel.reset" }), [setDuelingNpc, setPendingQuestBranch]);

  return { handleNpcDuel, confirmDuel, cancelDuel, duelFinishHandler, resetDuel, chooseCrime, chooseAgenda, chooseParting };
}
