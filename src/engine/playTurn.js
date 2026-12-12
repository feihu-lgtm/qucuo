import { getRngState, setRngState } from "../utils/rng.js";
import { loadSquares, serializeSquares } from "../domain/rules/map/mapSquares.js";
import { PHASE, turnMonitor, withTurnContext } from "../infra/turnMonitor.js";
import { createWebAi } from "./ports/ai.js";
import { createPhaseSetter } from "./turn/phaseSetter.js";
import { narrateTurn } from "./turn/narrateTurn.js";
import { finalizeTurn } from "./turn/finalizeTurn.js";
import { runShadowJudge, resolveShadowJudgeEnabled } from "./act/shadow/shadowJudge.js";
import { buildPresence } from "./prompt/index.js";
import { dropRolledBackEntries } from "../domain/rules/log/rollbackLog.js";
import { getRoadEventPending, setRoadEventPending } from "../features/roadevent/pending.js";

export const ROLLBACK_KEYS = [
  "room", "char", "dao", "skills", "inv", "exp", "pot", "flags",
  "mapData", "time", "varTree", "convo",
  // Review 修：move 路由叙事前结算内层位移后，若叙事中断/失败回滚，
  // innerRoomName 必须随快照复位——否则玩家被留在目的地白走一趟。
  "innerRoomName",
  // #776 Review 实证：喂肉/邀伴等叙事前结算写 companionState/questProgress——
  // 空输出判败回滚必须连这两键一起复原，否则肉花了、队友留了、任务旗推了。
  "companionState", "questProgress",
  // 批语快照随回合事务：空输出回滚/中途失败连它一起复原，不留错位批语
  "roundNotes",
];

function setterForKey(key) {
  return key === "varTree" ? "setVarTreeState" : `set${key[0].toUpperCase()}${key.slice(1)}`;
}

// WO-06：跨层 React ref 已清退，事务快照只留 store 状态 + rng + 格子。
export function captureSnapshot(getGameState) {
  const state = getGameState();
  return {
    state: {
      ...Object.fromEntries(ROLLBACK_KEYS.map((key) => [key, state[key]])),
      // WO-16D-3 初审修：prepSeeds 只进快照切片不进 ROLLBACK_KEYS——
      // 回滚不恢复它（备料缓存不属于回合事务），但影子/观测能拿到回合前引用，
      // 不受 narrate 期间后台 world.prep 入库/失效污染。
      prepSeeds: state.prepSeeds,
    },
    // Review F2 实证：路遇挂起随回合事务走——缓存抵达碰面空叙事回滚后，
    // 目的地/行进被撤回，挂起的选择条也必须一起死，否则点选项只会被过期。
    roadEventPending: getRoadEventPending() || null,
    rngState: getRngState(),
    squares: serializeSquares(),
    // 回合开始时已在主栏的条目（按对象身份记）：回滚时只撤本回合新写的世界变化。
    logEntries: new Set(Array.isArray(state.log) ? state.log : []),
  };
}

function restoreSnapshot(snapshot, getGameState, actions, tid) {
  for (const key of ROLLBACK_KEYS) {
    if (getGameState()[key] !== snapshot.state[key]) {
      actions[setterForKey(key)](snapshot.state[key], { raw: true }); // raw：回滚原样写回，不触发潜能折算
    }
  }
  setRngState(snapshot.rngState);
  loadSquares(snapshot.squares);
  if ("roadEventPending" in snapshot) setRoadEventPending(snapshot.roadEventPending || null);
  // 日志不整体回滚（玩家的行动行、报错、来信要留），只撤本回合写进去的进房、新人物、半截正文等。
  const log = getGameState().log;
  const next = dropRolledBackEntries(log, { before: snapshot.logEntries, tid });
  if (next !== log) actions.setLog?.(next);
}

// 回合编排器：事务快照 → narrateTurn（前哨判官+主叙事+尾章校对）
// → finalizeTurn（落盘+记账），任一环节过期/抛错走统一回滚或丢弃路径。
// WO-15：独立软结算通道已整块删除，settle 回合由判官管线裁定。
export async function playTurn(ctx, cmd, opts = {}) {
  const trace = ctx._trace || turnMonitor.start(cmd, { source: "engine", commandId: "turnCommit" });
  const turnCtx = { ...ctx, ai: ctx.ai || createWebAi() };
  const setPhase = createPhaseSetter(ctx, trace);
  const stale = (error) => {
    turnMonitor.transition(trace, PHASE.DISCARDED, "收到过期结果");
    return { ok: false, stale: true, ...(error && { error }) };
  };
  setPhase("machine");
  let snapshot;
  const getGameState = ctx.getGameState;
  const gameActions = ctx.gameActions;
  try {
    // useTurn 在 resolveIntent 前捕的快照优先（F1/F2 实证：喂肉/邀伴在 resolveIntent
    // 段落就落账，快照若等 playTurn 开场才捕，空输出回滚盖不住那部分）。
    snapshot = ctx.preSnapshot || captureSnapshot(getGameState);
    turnMonitor.add(trace, "app", "事务快照", { kind: "snapshot" });
    turnMonitor.add(trace, "feature", "engine.runTurn");
    turnMonitor.add(trace, "domain", "整理世界状态与叙事上下文");
    ctx.beforeRun?.();
    setPhase("ai");
    const turnOpts = { ...opts };
    const narrated = await narrateTurn(turnCtx, trace, cmd, turnOpts);
    if (narrated.stale) return stale();
    // D8 Review修：亲密门槛拒决回合——拒词与扣好感已在判官段直写落盘，
    // 无 turn 载荷不进 finalize/commit（否则 commitRound 缺载荷炸回合）。
    if (narrated.intimacyRefused) {
      // 夜班双修 Review 修：拒决回合时间照走——复合指令里用物/耗时动作在拒决前
      // 已生效（runUseItem 把时辰账留给 commitRound），早退跳过 commit 也得把这一刻
      // 扣了，否则物品花了效果落了时间不流。
      // 与 commitRound 同口径：搭话回合时间免费不扣——拒的是搭话式亲密也不扣。
      if (!(turnCtx.isTalk ?? opts.isTalk)) gameActions?.setTime?.((t) => t + 1);
      turnMonitor.finish(trace, "亲密门槛拒决");
      return { ok: true, done: true, intimacyRefused: true };
    }
    if (narrated.turnRefused) {
      // B02 无动作拒决（如判官提前拦截纯同伴切磋）：不进主叙事、不进 commitRound、不消耗游戏时间。
      turnMonitor.finish(trace, narrated.refuseReason || "回合拒决");
      return { ok: true, done: true, turnRefused: true, refuseKind: narrated.refuseKind, refuseReason: narrated.refuseReason };
    }
    // 空输出判败（核心律「AI 失败或空输出不推进、不耗时、不发奖」，派工定夺单）：
    // 一切回合——空串/全空白/AI 报错/只有结构化字段或标签没正文——整体回滚，
    // 时辰、状态、奖励、物品、旗一律不动；状态快照复原故也不留撤销点。
    // forcedEvent/风月曾是点状特例，今收口为通例（保留分众提示方便定位）。
    const proseEmpty = narrated.turn?.modelProseEmpty ?? !(narrated.turn?.narrativeText || "").trim();
    if (proseEmpty) {
      if (snapshot) withTurnContext(trace, () => restoreSnapshot(snapshot, getGameState, gameActions, trace.id));
      const why = turnOpts.forcedEvent ? "forcedEvent 叙事空回"
        : narrated.turn?.venueServiceSettle ? "venueService 叙事空回"
        : "叙事空回";
      turnMonitor.transition(trace, PHASE.ERROR, why);
      return { ok: false, error: new Error("天机空回——叙事一个字都没落地，时辰未动、分毫未取，可再试一次") };
    }
    // WO-16D 影子对账：回合前快照切片在 commit 前捕获（store 值不可变，引用即快照）。
    const shadowPre = resolveShadowJudgeEnabled(turnCtx.apiCfg) && !turnCtx.apiCfg?.extractionEnabled && snapshot
      ? {
        inv: snapshot.state.inv, flags: snapshot.state.flags, varTree: snapshot.state.varTree,
        room: snapshot.state.room, questProgress: getGameState?.()?.questProgress,
        prepSeeds: snapshot.state.prepSeeds,
        // WO-16D-M1 四类目 diff 吃全字段——缺一则 diff 按零算假损/死度量（Review 修）
        char: snapshot.state.char, exp: snapshot.state.exp, pot: snapshot.state.pot,
        skills: snapshot.state.skills, turn: snapshot.state.time,
        innerRoomName: turnCtx.innerRoomName ?? null,
        encounter: turnCtx.encounter || null,
      }
      : null;
    const finalized = await finalizeTurn({
      ctx: turnCtx, trace, turn: narrated.turn, turnOpts, opts, setPhase,
    });
    // commit 成功且未 stale 才 fire-and-forget；影子吃回合前快照、对比 commit 后现状，
    // 结果只进 trace/内存聚合，异常静默，绝不阻塞回合。
    // settle 双保险：turnCtx.isSettle 是 plan 派生主信号，opts.settle 是调用方直传——
    // 创造模式等路径可能出现 plan 未派生但 opts.settle 为真的回合（runTurnSteps 仍认它），
    // 任一命中都不跑影子（影子只在普通自由行动回合对账）。
    if (shadowPre && finalized?.ok && !finalized?.stale && !turnCtx.isStale?.() && !turnCtx.isSettle && !opts.settle && !opts.isSettle) {
      const liveAfter = getGameState?.() || {};
      const shadowPost = {
        inv: liveAfter.inv, flags: liveAfter.flags, varTree: liveAfter.varTree,
        room: liveAfter.room, turn: liveAfter.time,
        char: liveAfter.char, exp: liveAfter.exp, pot: liveAfter.pot,
        skills: liveAfter.skills, questProgress: liveAfter.questProgress,
      };
      // 同源喂料：在场名单用与 preparedPrompt 完全相同的 buildPresence 口径
      // （内层过滤+同伴出战位并入），吃回合前房间快照——影子输入才与真实判官一致。
      // isTalk 可靠信号在 plan/turnContext，opts.isTalk 仅兜底——普通搭话回合
      // opts 通常不带这个字段，漏掉会让 talkOnly 与在场名单都按非搭话算，对账失真。
      const isTalk = !!(turnCtx.isTalk ?? opts.isTalk);
      const presence = buildPresence({
        isTalk, lockedDestName: turnCtx.lockedDestName,
        room: shadowPre.room || {}, innerRoomName: turnCtx.innerRoomName,
        companionState: getGameState?.()?.companionState,
      });
      void runShadowJudge({
        cmd, preState: shadowPre, postState: shadowPost,
        ai: turnCtx.ai, apiCfg: turnCtx.apiCfg,
        convo: turnCtx.convo || [], isTalk,
        visibleNpcs: presence.visibleNpcsForAI, gm: !!turnCtx.gm, talkTarget: turnCtx.talkTarget ?? null,
        epoch: String(turnCtx.proseEpoch ?? "default"),
        isStale: turnCtx.isStale, epochGuard: turnCtx.proseEpochGuard,
        trace: (layer, label, fields) => turnMonitor.add(trace, layer, label, fields),
      }).catch(() => { /* 影子异常静默 */ });
    }
    return finalized;
  } catch (error) {
    if (ctx.isStale?.()) return stale(error);
    if (snapshot) withTurnContext(trace, () => restoreSnapshot(snapshot, getGameState, gameActions, trace.id));
    turnMonitor.transition(trace, PHASE.ERROR, String(error));
    return { ok: false, error };
  }
}
