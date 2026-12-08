// 随身装备按财力补回（主人口径：有钱人很快补上、品阶差一点；没钱的慢、差得多）。
// 被你买走（台账 sold）、被偷（stolen）、切磋/生死战掉落（dropped）的兵器、衣甲、饰物，
// 先记一笔待补（到期日按财力），到期后换上一件同类、品阶降档的新行头：
//   富户（品阶高或掌柜/土司/员外/千金/公子之类）1 日补回，降 1 档；
//   寻常人 3 日，降 1 档；穷苦人 7 日，降 2 档；白品封底。
// 新行头记进台账 bought（装备槽、已穿上），重新出场时 applyTradeToCarriedItems 叠回身上；
// 人在眼前的同时直接改房间名单。纯函数，随机走 (日, 人) 种子可复现。
import { CATALOG_INDEX, makeNamedItem } from "../../data/items/catalog.js";
import { seededRand } from "../../../utils/seededRandom.js";
import { calendarOf } from "../time/calendar.js";
import { itemKey } from "./npcTrade.js";

const GEAR = new Set(["weapon", "armor", "accessory"]);
const QUALITIES = ["白", "绿", "蓝", "紫", "橙", "红"];
const RICH_RE = /掌柜|商号|老板|土司|员外|千金|公子|少爷|小姐|富|贵|东家|管事/;
const WEALTH = { rich: { days: 1, drop: 1 }, middle: { days: 3, drop: 1 }, poor: { days: 7, drop: 2 } };

export function npcWealth(npc) {
  const text = [npc?.title, npc?.brief].filter(Boolean).join(" ");
  if ((npc?.levelCap ?? 1) >= 4 || RICH_RE.test(text)) return "rich";
  return (npc?.levelCap ?? 1) >= 2 ? "middle" : "poor";
}

const keyOf = (npc) => npc?.id ?? npc?.name;
const qualityOf = (item) => item?.quality || CATALOG_INDEX[item?.name]?.quality || "白";
const categoryOf = (item) => item?.category || CATALOG_INDEX[item?.name]?.category;

const restockable = (e) => !e.noRandomDrop && !e.forgeOnly && !e.uniqueArtifact && !(e.tags || []).includes("试刀");

function replacementFor(category, quality, drop, rng) {
  const idx = Math.max(0, QUALITIES.indexOf(quality) - drop);
  for (let q = idx; q >= 0; q -= 1) {
    // 试刀兵刃（只经铁匠来信）、镇店橙红（只经镇店锻造）与其他 noRandomDrop 物不进补货池，逐级回落时也一样
    const pool = Object.keys(CATALOG_INDEX).filter((n) => CATALOG_INDEX[n].category === category && CATALOG_INDEX[n].quality === QUALITIES[q] && restockable(CATALOG_INDEX[n]));
    if (pool.length) return makeNamedItem(pool[Math.floor(rng() * pool.length)]);
  }
  return null;
}

// 这个人身上已经丢了、还没排上补回的装备：台账卖走的 + 眼前名单里被偷/掉落的。
function lostGear(npc, rec) {
  const queued = new Set([...(rec?.restock || []).map((r) => r.lostKey), ...(rec?.restockDone || [])]);
  const fromSold = Object.entries(rec?.trade?.sold || {})
    .filter(([k, snap]) => snap && typeof snap === "object" && GEAR.has(snap.category) && !queued.has(k))
    .map(([k, snap]) => ({ lostKey: k, category: snap.category, quality: qualityOf(snap) }));
  const fromRoom = (npc?.carriedItems || [])
    .filter((i) => (i?.stolen || i?.dropped) && GEAR.has(categoryOf(i)) && !queued.has(itemKey(i)))
    .map((i) => ({ lostKey: itemKey(i), category: categoryOf(i), quality: qualityOf(i) }));
  return [...fromSold, ...fromRoom].filter((l) => l.lostKey);
}

/**
 * 每日结一次：给丢了装备的人排上补回日期；到期的换上新行头。
 * 返回 { npcState, room, logs } 或 null（今日无事）。
 */
export function restockGear(state) {
  const day = calendarOf(Number(state?.time) || 0).day;
  const npcs = state?.room?.npcs || [];
  let npcState = state?.npcState || {};
  let roomNpcs = npcs;
  let touched = false;
  const logs = [];
  const people = new Map(npcs.filter((n) => keyOf(n)).map((n) => [keyOf(n), n]));
  for (const key of Object.keys(npcState)) if (!people.has(key)) people.set(key, { name: npcState[key]?.name || key, id: key });
  for (const [key, npc] of people) {
    const rec = npcState[key] || {};
    const wealth = WEALTH[npcWealth(npc)];
    const newly = lostGear(npc, rec).map((l) => ({ ...l, dueDay: day + wealth.days }));
    const queue = [...(rec.restock || []), ...newly];
    if (!queue.length) continue;
    const due = queue.filter((r) => r.dueDay <= day);
    const waiting = queue.filter((r) => r.dueDay > day);
    const rng = seededRand(day, `restock:${key}`);
    const fresh = due.map((r) => replacementFor(r.category, r.quality, wealth.drop, rng))
      .filter(Boolean)
      .map((item, i) => ({ ...item, id: `${key}_restock_${day}_${i}`, slot: "equipment", equipped: true }));
    if (!newly.length && !fresh.length) continue;
    touched = true;
    const trade = rec.trade || { sold: {}, bought: [] };
    const done = [...(rec.restockDone || []), ...due.map((r) => r.lostKey)].slice(-60); // 已补过的不再重复补
    npcState = { ...npcState, [key]: { ...rec, name: npc.name ?? rec.name, restock: waiting, restockDone: done, trade: { ...trade, bought: [...(trade.bought || []), ...fresh] } } };
    if (fresh.length && people.get(key) && npcs.includes(people.get(key))) {
      roomNpcs = roomNpcs.map((n) => (keyOf(n) === key ? { ...n, carriedItems: [...(n.carriedItems || []), ...fresh] } : n));
      logs.push({ t: "sys", text: `  ${npc.name}换上了新行头：${fresh.map((f) => `「${f.name}」`).join("、")}。` });
    }
  }
  if (!touched) return null;
  return { npcState, room: roomNpcs === npcs ? null : { ...state.room, npcs: roomNpcs }, logs };
}

export const gearRestockRule = {
  id: "npc.gear-restock",
  deps: (state) => [calendarOf(Number(state.time) || 0).day, state.room?.name],
  run(state, { firstRun } = {}) {
    if (firstRun) return null;
    const res = restockGear(state);
    if (!res) return null;
    return { changes: { npcState: res.npcState, ...(res.room ? { room: res.room } : {}) }, logs: res.logs };
  },
};
