// 建筑透镜：一栋建筑「此刻所在的活世界」的只读切片，所有建筑界面共用（建筑接入活世界的打样）。
// ------------------------------------------------------------------
// 读：据点快照（生效局势卡、物价倍率）、已传到本据点的风声、此刻在这间房里的人。
// 算：议价后的实际物价倍率（智谋、魅力削局势溢价，口径同 economy/bargain.js）。
// 不写任何状态；建筑各自的玩法差异（停运、悬赏、祈福加成……）见 docs/_archive/建筑接入活世界工单.md，
// 一律写成读透镜的小纯函数，不在界面里各自去读 varTree。
import { getDistrictSnapshot, getKnownEventsForDistrict } from "./projectWorld.js";
import { statAdjustPriceMod, statShaveRatio } from "../economy/bargain.js";
import { priceModFor } from "../npc/npcTradeFlow.js";
import { isNpcVisibleInInnerRoom } from "../map/innerMap.js";

const CATEGORY_LABEL = Object.freeze({
  all: "全场", medicine: "伤药", food: "吃食", incense: "香烛",
  weapon: "兵刃", armor: "护甲", accessory: "饰物", misc: "杂物",
});

const EMPTY_LENS = Object.freeze({
  district: null, situations: [], rumors: [], events: [], people: [],
  rawPriceMod: null, effectivePriceMod: null, shaveRatio: 0, stats: { wit: 5, charm: 5 },
});

/**
 * @param state    { time, varTree, room, innerRoomName }
 * @param building 当前打开的建筑（district 缺省取当前据点）
 * @param opts.registry 活世界注册表（buildDefaultRegistry 的产物，由 app 层缓存后传入）
 * @param opts.stats    生效六维（effectiveSpecialNow），议价用智谋、魅力
 */
export function buildingLens(state, building, { registry, stats = {} } = {}) {
  const district = building?.district || state?.room?.name || null;
  if (!district || !registry) return { ...EMPTY_LENS, district };
  const world = { time: state?.time ?? 0, varTree: state?.varTree || {} };
  const snap = getDistrictSnapshot(world, district, registry);
  const wit = stats.智谋 ?? 5;
  const charm = stats.魅力 ?? 5;
  const rawPriceMod = Object.keys(snap.priceMod || {}).length ? snap.priceMod : null;
  const effectivePriceMod = rawPriceMod ? statAdjustPriceMod(rawPriceMod, { wit, charm }) : null;
  const situations = (snap.situations || []).map((s) => ({ id: s.id, label: s.label, hint: s.promptHint || "", priceMod: s.priceMod || null }));
  const knownEvents = getKnownEventsForDistrict(world, district, 5);
  // 戏园/书坊等要「还没传到本地」的世界事件：同一套排序去重，但不按 knownDistricts 过滤
  const allEvents = (world.varTree?.世界?.事件录 || [])
    .slice()
    .sort((a, b) => (b.turn || 0) - (a.turn || 0))
    .slice(0, 5);
  const rumors = knownEvents.slice(0, 3)
    .map((e) => e.summary || e.text || e.title || "")
    .filter(Boolean);
  // 事件录原对象：拍卖/戏园等工单要按事件类型做玩法差异（透镜补 events，规矩见工单）
  const events = knownEvents;
  const here = state?.room?.name === district ? state.room.npcs || [] : [];
  const people = here
    .filter((n) => n && !n.beast && isNpcVisibleInInnerRoom(district, state?.innerRoomName, n))
    .map((n) => ({ name: n.name, title: n.title || n.role || "", squadName: n.squadName || null, npc: n }));
  return { district, situations, rumors, events, worldEvents: allEvents, people, rawPriceMod, effectivePriceMod, shaveRatio: statShaveRatio({ wit, charm }), stats: { wit, charm } };
}

export function lensIsEmpty(lens) {
  return !lens || (!lens.situations.length && !lens.rumors.length && !lens.people.length);
}

const pct = (mod) => `${mod > 1 ? "+" : ""}${Math.round((mod - 1) * 100)}%`;

/**
 * 价格标签：按「实际成交」的倍率写（议价削过之后），每个品类一条，括注是哪张局势卡造成的；
 * 议价确实削了溢价时，再补一条说明，让玩家看见智谋、魅力在起作用。
 */
export function worldPriceNotes(lens) {
  const eff = lens?.effectivePriceMod;
  if (!eff) return [];
  const notes = [];
  for (const [cat, mod] of Object.entries(eff)) {
    if (mod === 1) continue;
    const causes = lens.situations.filter((s) => s.priceMod && (s.priceMod[cat] != null || s.priceMod.all != null)).map((s) => s.label);
    notes.push(`${CATEGORY_LABEL[cat] || cat}${pct(mod)}${causes.length ? `（${causes.join("、")}）` : ""}`);
  }
  const shaved = Object.entries(lens.rawPriceMod || {}).some(([cat, raw]) => raw > 1 && (eff[cat] ?? raw) < raw);
  if (shaved) notes.push(`议价：局势加价少收 ${Math.round(lens.shaveRatio * 100)}%（智谋 ${lens.stats.wit}·魅力 ${lens.stats.charm}）`);
  return notes;
}

/** 建筑商铺货品按实际倍率改价；记下原价与倍率，供界面标「原价」。只改 buyPrice，不动 sellPrice。 */
export function applyWorldPriceToShopItems(items, priceMod) {
  if (!priceMod) return items;
  return (items || []).map((item) => {
    if (item?.buyPrice == null) return item;
    const mod = priceModFor(item, priceMod);
    if (mod === 1) return item;
    return { ...item, basePrice: item.buyPrice, buyPrice: Math.max(1, Math.round(item.buyPrice * mod)), worldMod: mod };
  });
}
