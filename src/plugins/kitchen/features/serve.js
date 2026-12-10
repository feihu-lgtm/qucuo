// KITCHEN-2 呈菜上席（features 层）：复用 cookMeal 结算链——评分/潜能/十一艺/营生账
// 全走既有链，不建平行体系；附加驻灶账（客位/2时辰/银两/好感按评分档确定性结付）。
// 起灶统一 W1-C（遗产标记）：本文件是旧 sessionCore 驻灶的呈菜路径；
// 新「营业上席」结算器在 src/domain/rules/kitchen/serveRules.js（isServeDestination 契约），
// 支付/好感档以该处 SERVE_PAY_BANDS 为唯一出处，本文件不再私订口径。
import { cookMeal } from "../../../features/buildings/venue.js";
import { INITIAL_FAVORABILITY } from "../../../domain/rules/npc/npcAwareness.js";
import { add, applyWrite, set } from "../../../domain/rules/state/applyWrite.js";
import { kitchenSessionOf, kitchenOpenAt, GUEST_HOURS } from "../rules/sessionCore.js";
import { dayOfTime } from "../../../domain/rules/economy/pouch.js";
import { SERVE_PAY_BANDS } from "../../../domain/rules/kitchen/serveRules.js";

// 支付/好感档：派生自 serveRules 的 SERVE_PAY_BANDS（唯一出处），不许在此另写数字。
export const SERVE_PAY = Object.freeze(Object.fromEntries(SERVE_PAY_BANDS.map((b) => [b.label, b.pay])));
export const SERVE_FAVOR = Object.freeze(Object.fromEntries(SERVE_PAY_BANDS.map((b) => [b.label, b.favor])));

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
  // 定价同源：直接用 cookMeal 灶上实际算出的评分（锅质/配合/新鲜度/包浆加成全含），
  // 不另行复算——客人付的银两与好感档永远对得上日志里的「灶上评分」（Review 错账修）。
  const tier = result.cook.tier;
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
  // 客人吃不是玩家吃：cookMeal 按自用链写的回血与食物 buff 全数剥掉（Review 修），
  // 材料照扣、评分照算——自用效果误给玩家即错账。
  result.changes.char = { ...(result.changes.char || state.char), hp: state.char?.hp, money: (state.char?.money || 0) + pay };
  if (result.changes.flags) delete result.changes.flags; // cookMeal 此处只添食物 buff 旗
  result.changes.time = (Number(state.time) || 0) + GUEST_HOURS;
  // 事实错位修（Review）：cookMeal 的产出按「玩家自用」写——回血/增益日志行、
  // settle 尾句「玩家随即趁热吃了」、settleFact「趁热吃了」全与已剥离的状态不符，
  // AI 据此会误叙玩家自己吃了。这里逐处改写为客人吃（同根同源，不留二手事实）。
  result.logs = (result.logs || []).filter((l) => !/气血回复/.test(l?.text || ""));
  result.logs.unshift({
    t: "stat",
    text: `  「${dishName || "席上菜"}」端给座上的${guestName} · 收银 ${pay} 两 · 好感 +${favor}`,
  });
  if (typeof result.settle === "string") {
    result.settle = result.settle.replace(
      "玩家随即趁热吃了。",
      `玩家把菜端给座上的${guestName}，是客人吃的——叙事写客人品菜与掌柜收银，不写玩家自食。`,
    );
  }
  if (result.settleOptions?.settleFact) {
    result.settleOptions = {
      ...result.settleOptions,
      settleFact: result.settleOptions.settleFact.replace(
        "，趁热吃了",
        `，端给座上的${guestName}吃了，收银${pay}两、好感+${favor}`,
      ),
    };
  }
  result.served = { guest: guestName, tier, pay, favor, score: result.cook.score };
  return result;
}
