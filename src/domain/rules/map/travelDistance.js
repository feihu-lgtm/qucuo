// 路程：从玩家此刻所在（据点 + 内层房）走到某据点某内层房，要走几步、合几个时辰。
// 口径与实际移动一致：外层每一程、内层每一步都是一格时间（一个小时，即半个时辰）；
// 从内层房出据点时「先自动回锚点再出发」不另计（outerMove 的用户拍板口径），
// 到了目标据点从锚点按内层出口一步步走到目标房。
// 外层只走已解锁的据点（未解锁的此路未通，算不出路程返回 null）；不要求探明——选址菜单列全图。
// 纯函数，不碰状态。
import { QUCUO_MAP, findPath, isNodeUnlocked } from "../../data/map/qucuoMap.js";
import { INNER_MAP, getDistrictAnchor, isInnerExitUnlocked } from "./innerMap.js";

const completedOf = (questProgress) => new Set(Object.entries(questProgress || {})
  .filter(([, p]) => p?.status === "completed" || p?.done).map(([id]) => id));

/** 据点是否已对玩家开启（外层门禁） */
export function isDistrictOpen(district, { questProgress, flags } = {}) {
  return Boolean(QUCUO_MAP[district]) && isNodeUnlocked(district, { completedQuests: completedOf(questProgress), flags: flags || [] });
}

/** 内层两房之间的步数（只穿过进得去的房间）；走不到返回 null */
export function innerHops(district, from, to, ctx = {}) {
  const rooms = INNER_MAP[district]?.rooms;
  if (!rooms?.[from] || !rooms?.[to]) return null;
  if (from === to) return 0;
  const enterable = (name) => Boolean(rooms[name]) && isInnerExitUnlocked(rooms[name].unlockCondition, ctx);
  const seen = new Set([from]);
  let frontier = [from];
  for (let steps = 1; frontier.length; steps += 1) {
    const next = [];
    for (const cur of frontier) {
      for (const dest of Object.values(rooms[cur]?.exits || {})) {
        if (!dest || seen.has(dest) || !enterable(dest)) continue;
        if (dest === to) return steps;
        seen.add(dest);
        next.push(dest);
      }
    }
    frontier = next;
  }
  return null;
}

/** 外层程数：已解锁据点之间的最短路；不通返回 null */
export function outerLegs(fromDistrict, toDistrict, ctx = {}) {
  if (fromDistrict === toDistrict) return 0;
  const done = completedOf(ctx.questProgress);
  const allowed = new Set(Object.keys(QUCUO_MAP).filter((d) => isNodeUnlocked(d, { completedQuests: done, flags: ctx.flags || [] })));
  const path = findPath(fromDistrict, toDistrict, allowed);
  return path ? path.length : null;
}

/**
 * 从 here（{ district, inner }）到 target（{ district, inner }）要走的格数（一格 = 一个小时 = 半个时辰）。
 * inner 缺省按锚点算。走不到返回 null。
 */
export function travelTicks(here, target, ctx = {}) {
  const fromD = here?.district;
  const toD = target?.district;
  if (!fromD || !toD) return null;
  const toAnchor = getDistrictAnchor(toD);
  const toRoom = target.inner || toAnchor;
  if (fromD === toD) {
    const fromRoom = here.inner || getDistrictAnchor(fromD);
    if (!fromRoom || !toRoom) return 0;
    return innerHops(toD, fromRoom, toRoom, ctx);
  }
  const legs = outerLegs(fromD, toD, ctx);
  if (legs == null) return null;
  if (!toAnchor || !toRoom || toRoom === toAnchor) return legs;
  const hops = innerHops(toD, toAnchor, toRoom, ctx);
  return hops == null ? null : legs + hops;
}

const NUM = ["零", "一", "两", "三", "四", "五", "六", "七", "八", "九", "十"];
function cnNumber(n) {
  if (n <= 10) return NUM[n];
  if (n < 20) return `十${n % 10 ? NUM[n % 10].replace("两", "二") : ""}`;
  const tens = Math.floor(n / 10);
  const ones = n % 10;
  return `${NUM[tens].replace("两", "二")}十${ones ? NUM[ones].replace("两", "二") : ""}`;
}

/** 格数写成时辰：0 → 就在此处；1 → 半个时辰；3 → 一个半时辰；4 → 两个时辰。null → 此路未通 */
export function ticksToShichen(ticks) {
  if (ticks == null) return "此路未通";
  if (ticks <= 0) return "就在此处";
  const whole = Math.floor(ticks / 2);
  const half = ticks % 2 === 1;
  if (!whole) return "半个时辰";
  return `${cnNumber(whole)}个${half ? "半" : ""}时辰`;
}
