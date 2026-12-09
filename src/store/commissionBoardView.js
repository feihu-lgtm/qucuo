// 告示栏「民间委托」一栏的只读视图：此刻挂着的（附七维加成标签）、手头接着的（附能否交差）。
import { MAX_ACTIVE_COMMISSIONS, commissionBoard, commissionBoosts } from "../domain/rules/quests/radiantCommission.js";
import { commissionReady } from "../features/quest/logic.js";

export function commissionBoardView({ district, time, varTree, questProgress = {}, flags = [], special = {}, inv = [] } = {}) {
  const active = Object.entries(questProgress || {})
    .filter(([, p]) => p?.active && p?.snapshot?.radiant)
    .map(([id, p]) => ({ ...p.snapshot, id, ready: commissionReady(p, inv) }));
  const available = commissionBoard({ district, time, varTree, flags })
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
