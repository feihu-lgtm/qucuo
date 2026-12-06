// KITCHEN-2 呈菜上席（features 层）：复用 cookMeal 结算链——评分/潜能/十一艺/营生账
// 全走既有链，不建平行体系；附加驻灶账（客位/2时辰/银两/好感按评分档确定性结付）。
import { cookMeal } from "../../../features/buildings/venue.js";
import { matchRecipe } from "../../../domain/rules/economy/cooking.js";
import { cookLedgerOf, cookScore, scoreTier } from "../../../domain/rules/economy/cookArt.js";
import { dayOfTime } from "../../../domain/rules/economy/pouch.js";
import { INITIAL_FAVORABILITY } from "../../../domain/rules/npc/npcAwareness.js";
import { add, applyWrite, set } from "../../../domain/rules/state/applyWrite.js";
import { kitchenSessionOf, kitchenOpenAt, GUEST_HOURS } from "../rules/sessionCore.js";

// ── 呈菜上席：复用 cookMeal 结算（评分/潜能/十一艺/营生账全走既有链）────
// 附加驻灶账：客位清空、2 时辰推进、银两按评分档确定性结付、好感随档。
export const SERVE_PAY = Object.freeze({ 绝品: 12, 上品: 8, 中品: 5, 下品: 2 });
export const SERVE_FAVOR = Object.freeze({ 绝品: 4, 上品: 3, 中品: 2, 下品: 1 });

export function serveDishToGuest(state, { guestName, materials, techniqueId, cookwareId, flavorId, dishName }) {
  const session = kitchenSessionOf(state);
  if (!session.active) return { logs: [{ t: "err", text: "  还没开灶。" }] };
  if (!session.seats.includes(guestName)) return { logs: [{ t: "err", text: `  ${guestName || "？"}不在座上。` }] };
  if (!kitchenOpenAt(state.time)) return { logs: [{ t: "err", text: "  时辰不到，灶还没开火。" }] };
  const result = cookMeal(state, {
    materials, techniqueId, cookwareId, flavorId,
    dish: { name: dishName || "席上菜" },
  });
  if (!result.changes) return result; // 技法未练成/锅不对等错误原样透传
  // 定价用分：与 cookMeal 同输入复算同一 cookScore（确定性同值，不另起炉灶）
  const ledger = cookLedgerOf(state);
  const recipe = matchRecipe(materials, techniqueId);
  const pot = cookwareId ? undefined : undefined; // 炊具对象由 cookMeal 内部解析，定价分不含锅质差——按同链无锅传参复算
  const score = cookScore({
    special: state.char?.special, ledger, techniqueId,
    cookware: null, items: [], recipe, flavorId: flavorId || null, day: dayOfTime(state.time),
  });
  void pot;
  const tier = scoreTier(score.total).label;
  const pay = SERVE_PAY[tier];
  const favor = SERVE_FAVOR[tier];
  const priorVarTree = result.changes.varTree;
  const serveDay = dayOfTime(state.time);
  result.changes.varTree = (prev) => {
    let vt = priorVarTree(prev);
    const cur = vt.世界?.驻灶 || {};
    const sameDay = cur.servedDay === serveDay;
    const nextSession = {
      ...cur,
      seats: (cur.seats || []).filter((n) => n !== guestName),
      servedDay: serveDay,
      servedToday: (sameDay ? cur.servedToday || 0 : 0) + 1,
      earningsToday: (sameDay ? cur.earningsToday || 0 : 0) + pay,
      totalServed: (cur.totalServed || 0) + 1,
    };
    vt = { ...vt, 世界: { ...(vt.世界 || {}), 驻灶: nextSession } };
    // 好感：照过面的累加，没照过面的按初始好感起底（与分赠厨房同口径）
    const existing = vt.角色?.[guestName]?.好感度;
    const write = typeof existing === "number"
      ? add(["角色", guestName, "好感度"], favor)
      : set(["角色", guestName, "好感度"], INITIAL_FAVORABILITY + favor);
    vt = applyWrite({ varTree: vt }, write).state.varTree;
    return vt;
  };
  result.changes.char = { ...(result.changes.char || state.char), money: (state.char?.money || 0) + pay };
  result.changes.time = (Number(state.time) || 0) + GUEST_HOURS;
  result.served = { guest: guestName, tier, pay, favor, score: score.total };
  return result;
}
