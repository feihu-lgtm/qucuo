// 告示栏「民间委托」一栏的只读视图：此刻挂着的（附七维加成标签）、手头接着的（附能否交差）。
import { MAX_ACTIVE_COMMISSIONS, commissionBoard, commissionBoosts } from "../domain/rules/quests/radiantCommission.js";
import { commissionBoardArgs, commissionReady } from "../features/quest/logic.js";

// 告示栏按此刻存档重算（死活、解锁、随身交易台账），与接单时 acceptCommission 同一组入参
export function commissionBoardView({ district, time, varTree, questProgress = {}, flags = [], special = {}, inv = [], npcState = null, char = null } = {}) {
  const active = Object.entries(questProgress || {})
    .filter(([, p]) => p?.active && p?.snapshot?.radiant)
    .map(([id, p]) => ({ ...p.snapshot, id, ready: commissionReady(p, inv, { varTree }) }));
  const state = { time, varTree, flags, questProgress, inv, npcState, char: char || { special } };
  const available = commissionBoard(commissionBoardArgs(state, district))
    .filter((c) => !flags.includes(`quest_done_${c.id}`) && !questProgress?.[c.id]?.active)
    .map((c) => ({ ...c, ...commissionBoosts(c, special) }));
  return { available, active, full: active.length >= MAX_ACTIVE_COMMISSIONS };
}

/** 手头接着的民间委托（右栏任务面用）：快照原样带出，另标能否交差 */
export function activeCommissionsView({ questProgress = {}, inv = [] } = {}) {
  return Object.entries(questProgress || {})
    .filter(([, p]) => p?.active && p?.snapshot?.radiant)
    .map(([id, p]) => ({ ...p.snapshot, id, ready: commissionReady(p, inv) }));
}
