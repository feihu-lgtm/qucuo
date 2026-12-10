// COOK-2 食材袋：包袱上方单开一格，陈列食材、调料、酒曲、基底与 ★ 奇珍。
// 底层仍是同一个背包（inv），这里只做分区、容量与新鲜度的纯函数，不动存档结构：
//   - 分区：调料、肉、鱼、菜、主食、基底与曲、其他；
//   - 容量：随身 40 份，背篓 +20、马帮驮袋 +40；超出的料留在普通包袱并提示；
//   - 新鲜度：肉 3 天、鱼 2 天、鲜菜 4 天变「不新鲜」，再过同样天数「馊了」；调料、干货、曲、基底、腌卤不坏。
//     天数按游戏日计，物件第一次进袋时由 pouchFreshnessRule 盖上 bornDay（旧存档首见即盖，不迁移）。
// 成品菜、酒、药、遗物信物不进袋，留在普通包袱。
import { POUCH_ZONE_BY_NAME } from "../../data/items/ingredients.js";
import { CATALOG_INDEX } from "../../data/items/catalog.js";
import { calendarOf } from "../time/calendar.js";
import { evaluateAging, isDarkOrCompostItem, isPreservedItem } from "../kitchen/preservation.js";

export const POUCH_ZONES = Object.freeze(["调料", "肉", "鱼", "菜", "主食", "基底与曲", "其他"]);
export const POUCH_BASE_CAPACITY = 40;
export const POUCH_EXPANSIONS = Object.freeze({ 背篓: 20, 马帮驮袋: 40 });
export const SHELF_DAYS = Object.freeze({ 肉: 3, 鱼: 2, 菜: 4 });
// 干货与腌卤过的不坏（同分区里的例外）
const KEEPS = new Set(["锦官城干笋", "干巴菌", "宣威火腿", "叙府芽菜", "泡海椒", "雕梅"]);
const POUCH_KIND_TAGS = ["食材", "调味品", "曲", "基底"];
const NOT_POUCH_TAGS = ["酒", "丹药", "菜肴", "遗物", "任务", "信物", "药"];
// 背包里的「背篓」本是行囊，背着才扩容，自己不占食材袋
// 背篓只在鱼定村货郎那里有卖（产地锁到据点，与锅具同走 npcShop 的产地货）
export const POUCH_ORIGIN_GOODS = Object.freeze([{ name: "背篓", district: "鱼定村", shop: "杂货" }]);

const nameOf = (it) => (typeof it === "object" ? it?.name : it) || "";
const tagsOf = (it) => {
  if (typeof it === "object" && Array.isArray(it?.tags)) return it.tags;
  const n = nameOf(it);
  return n && Array.isArray(CATALOG_INDEX[n]?.tags) ? CATALOG_INDEX[n].tags : [];
};

export function pouchZoneOf(item) {
  const name = nameOf(item);
  if (!name) return null;
  const tags = tagsOf(item);
  if (tags.some((t) => NOT_POUCH_TAGS.includes(t))) return null;
  if (POUCH_ZONE_BY_NAME[name]) return POUCH_ZONE_BY_NAME[name];
  // 分区标签只认生料：纯熟食成品（青稞饼/干粮，有「食品」无「食材」）不是下锅的料——
  // 成品留普通包袱，不占食材袋份数（Review：熟食占格把生料挤出袋）。
  // 蜂蜜这类「食品+食材」双标的是可直食的生料，照进袋（Review 三轮：门禁不得误伤）。
  if (tags.includes("食品") && !tags.includes("食材")) return null;
  const zoneTag = tags.find((t) => POUCH_ZONES.includes(t) && t !== "其他");
  if (zoneTag) return zoneTag;
  if (name.includes("★") || item?.rare) return "其他";
  if (tags.includes("调味品") || tags.includes("调料")) return "调料";
  if (tags.some((t) => POUCH_KIND_TAGS.includes(t))) return "其他";
  return null;
}

export const isPouchItem = (item) => pouchZoneOf(item) != null;
// 荤油/荤汁类调料（如瀚海黑羊尾油、滇南苦撒汁）仍归「调料」区，但显式标「荤」供素斋忌口判定。
export const isMeatSeasoning = (item) => tagsOf(item).includes("荤");

export function pouchCapacity(inv) {
  const names = new Set((inv || []).map(nameOf));
  return POUCH_BASE_CAPACITY + Object.entries(POUCH_EXPANSIONS).reduce((s, [n, add]) => s + (names.has(n) ? add : 0), 0);
}

export function shelfDaysOf(item, options = {}) {
  const zone = pouchZoneOf(item);
  const name = nameOf(item);
  if (isPreservedItem(item, options)) return null;
  if (!isDarkOrCompostItem(item) && item?.perishable !== true && CATALOG_INDEX[name]?.perishable === false) return null;
  if (!zone || KEEPS.has(name) || tagsOf(item).includes("腌卤")) return null;
  // 单件覆盖优先（COOK-8）：物件自带 shelfDays（奇珍母版 fingerprint，如高原奶酥 5/秘境灵果 7）
  // 压过分区默认——珍稀物料性各异，zone 一刀切会错账。
  const own = Number(typeof item === "object" ? item?.shelfDays : NaN);
  if (Number.isFinite(own) && own > 0) return own;
  // COOK-10：名录显式声明 freshnessDays（null=干货/腌腊/调料不坏，正整数=自定义保鲜天数）
  const hasOwnFresh = typeof item === "object" && item != null && Object.hasOwn(item, "freshnessDays");
  const freshSpec = hasOwnFresh
    ? item.freshnessDays
    : (CATALOG_INDEX[name] && Object.hasOwn(CATALOG_INDEX[name], "freshnessDays") ? CATALOG_INDEX[name].freshnessDays : undefined);
  if (freshSpec === null) return null;
  const freshNum = Number(freshSpec);
  if (Number.isFinite(freshNum) && freshNum > 0) return freshNum;
  return SHELF_DAYS[zone] ?? null;
}

export const dayOfTime = (time) => calendarOf(Number(time) || 0).day;

// 新鲜度：{ state: 不坏 | 新鲜 | 不新鲜 | 馊了, daysLeft }；daysLeft 是到下一档还剩几天。
// extraDays：COOK-12 厨艺功法的随身保鲜延长（缺省 0，逐字不变）
export function freshnessOf(item, day, extraDays = 0, options = {}) {
  if (isDarkOrCompostItem(item) && item?.spoiled === true) return { state: "馊了", daysLeft: 0 };
  if (isPreservedItem(item, options)) {
    const aging = evaluateAging(item, day);
    return aging ? { state: "不坏", daysLeft: null, aging } : { state: "不坏", daysLeft: null };
  }
  const base = shelfDaysOf(item, options);
  if (base == null) return { state: "不坏", daysLeft: null };
  const shelf = base + Math.max(0, Number(extraDays) || 0);
  const born = Number(item?.bornDay);
  if (!Number.isFinite(born)) return { state: "新鲜", daysLeft: shelf };
  const age = Math.max(0, (Number(day) || 0) - born);
  if (age < shelf) return { state: "新鲜", daysLeft: shelf - age };
  if (age < shelf * 2) return { state: "不新鲜", daysLeft: shelf * 2 - age };
  return { state: "馊了", daysLeft: 0 };
}

// 快坏了：新鲜且只剩一天，或已不新鲜。
export const isSpoilingSoon = (f) => (f.state === "新鲜" && f.daysLeft <= 1) || f.state === "不新鲜";

const Q_RANK = { 红: 6, 橙: 5, 紫: 4, 蓝: 3, 绿: 2, 白: 1 };

// 把背包拆成食材袋与普通包袱：按背包顺序数，前 capacity 份进袋，多的留在包袱（overflow）。
// 袋里同名同品阶同新鲜度叠一格，高品阶、★ 奇珍、快坏的排前面。
export function pouchView(inv, day, options = {}) {
  const list = Array.isArray(inv) ? inv : [];
  const capacity = pouchCapacity(list);
  const inPouch = [];
  const rest = [];
  let overflow = 0;
  list.forEach((item, index) => {
    if (isPouchItem(item) && inPouch.length < capacity) inPouch.push({ item, index });
    else {
      if (isPouchItem(item)) overflow += 1;
      rest.push({ item, index });
    }
  });
  const cells = new Map();
  for (const { item, index } of inPouch) {
    const fresh = freshnessOf(item, day, 0, options);
    const quality = (typeof item === "object" && item?.quality) || "白";
    const key = `${nameOf(item)}|${quality}|${fresh.state}|${fresh.daysLeft ?? "x"}`;
    const cell = cells.get(key);
    if (cell) { cell.count += 1; cell.indices.push(index); }
    else {
      cells.set(key, {
        key, name: nameOf(item), quality, zone: pouchZoneOf(item), item, count: 1, indices: [index],
        freshness: fresh, star: nameOf(item).includes("★"), spoiling: isSpoilingSoon(fresh),
      });
    }
  }
  const sorted = [...cells.values()].sort((a, b) => (
    (Number(b.spoiling) - Number(a.spoiling))
    || (Number(b.star) - Number(a.star))
    || ((Q_RANK[b.quality] || 0) - (Q_RANK[a.quality] || 0))
    || POUCH_ZONES.indexOf(a.zone) - POUCH_ZONES.indexOf(b.zone)
    || a.name.localeCompare(b.name, "zh")
  ));
  const zones = POUCH_ZONES.map((zone) => ({ zone, cells: sorted.filter((c) => c.zone === zone) })).filter((z) => z.cells.length);
  return {
    used: inPouch.length, capacity, overflow,
    spoilingCount: sorted.filter((c) => c.spoiling).reduce((s, c) => s + c.count, 0),
    cells: sorted, zones,
    restIndices: rest.map((r) => r.index),
  };
}

// 盖新鲜度戳：会坏的料进背包时记下游戏日（旧档里没有戳的也在首见时补盖）。
export const pouchFreshnessRule = {
  id: "cooking.pouch-freshness",
  deps: (state) => [state.inv, dayOfTime(state.time)],
  run(state) {
    const day = dayOfTime(state.time);
    const inv = state.inv || [];
    const opts = { perishable: state?.perishable };
    if (!inv.some((it) => typeof it === "object" && it && shelfDaysOf(it, opts) != null && !Number.isFinite(Number(it.bornDay)))) return null;
    return {
      changes: {
        inv: (prev) => (prev || []).map((it) => (
          typeof it === "object" && it && shelfDaysOf(it, opts) != null && !Number.isFinite(Number(it.bornDay))
            ? { ...it, bornDay: day } : it
        )),
      },
    };
  },
};
