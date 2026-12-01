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

export const ROLLBACK_KEYS = [
  "room", "char", "dao", "skills", "inv", "exp", "pot", "flags",
  "mapData", "time", "varTree", "convo",
  // Review 修：move 路由叙事前结算内层位移后，若叙事中断/失败回滚，
  // innerRoomName 必须随快照复位——否则玩家被留在目的地白走一趟。
  "innerRoomName",
];

function setterForKey(key) {
  return key === "varTree" ? "setVarTreeState" : `set${key[0].toUpperCase()}${key.slice(1)}`;
}

// WO-06：跨层 React ref 已清退，事务快照只留 store 状态 + rng + 格子。
function captureSnapshot(getGameState) {
  const state = getGameState();
  return {
    state: {
      ...Object.fromEntries(ROLLBACK_KEYS.map((key) => [key, state[key]])),
      // WO-16D-3 初审修：prepSeeds 只进快照切片不进 ROLLBACK_KEYS——
      // 回滚不恢复它（备料缓存不属于回合事务），但影子/观测能拿到回合前引用，
      // 不受 narrate 期间后台 world.prep 入库/失效污染。
      prepSeeds: state.prepSeeds,
    },
    rngState: getRngState(),
    squares: serializeSquares(),
    // 回合开始时已在主栏的条目（按对象身份记）：回滚时只撤本回合新写的世界变化。
    logEntries: new Set(Array.isArray(state.log) ? state.log : []),
  };
}

function restoreSnapshot(snapshot, getGameState, actions, tid) {
  for (const key of ROLLBACK_KEYS) {
    if (getGameState()[key] !== snapshot.state[key]) {
      actions[setterForKey(key)](snapshot.state[key]);
    }
  }
  setRngState(snapshot.rngState);
  loadSquares(snapshot.squares);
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
    snapshot = captureSnapshot(getGameState);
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
    // 空叙事整回合回滚：forcedEvent 段（任务 ❢/分支）正文一个字都没写出来时
    // 与天机暂阻同论——不收时辰、不置旗不发奖，玩家重试能重新出这一段
    //（用户实证：接口正常但 output 空，回合照扣、剧情永久丢失）。
    if (turnOpts.forcedEvent && (narrated.turn?.modelProseEmpty ?? !(narrated.turn?.narrativeText || "").trim())) {
      if (snapshot) withTurnContext(trace, () => restoreSnapshot(snapshot, getGameState, gameActions, trace.id));
      turnMonitor.transition(trace, PHASE.ERROR, "forcedEvent 叙事空回");
      return { ok: false, error: new Error("天机空回——叙事一个字都没落地") };
    }
    // WO-27B 风月服务空正文保护：判官签了 venueService 账的回合，AI 叙事失败或
    // 空正文与 forcedEvent 同等中止 commitRound——绝不扣银发奖（设计稿 §2.2 硬律）。
    if (narrated.turn?.venueServiceSettle && (narrated.turn?.modelProseEmpty ?? !(narrated.turn?.narrativeText || "").trim())) {
      if (snapshot) withTurnContext(trace, () => restoreSnapshot(snapshot, getGameState, gameActions, trace.id));
      turnMonitor.transition(trace, PHASE.ERROR, "venueService 叙事空回");
      return { ok: false, error: new Error("天机空回——风月服务叙事未落地，分文未动") };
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
