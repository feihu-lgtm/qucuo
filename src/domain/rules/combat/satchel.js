// BATTLE-3 锦囊：战中开锦囊——丹药照丹药自带、膳食照菜谱自带的数值当口回足（该回多少就回多少），
// 约束只有两条：膳食占腹余（每人一场三分），同名丹药多服有丹毒（第二颗起减半、第四颗起无效）。
// 纯函数；战中只读物件 consumable，不改物件数据。
import { BATTLE_TUNE } from "./battleTune.js";
import { isBattleUsableConsumable } from "./battleItems.js";
import { WINE_TAGS } from "../kitchen/chefErrand.js";

const MEAT_RE = /肉|鸡|鸭|鹅|羊|牛|猪|肘|蹄|鱼|虾|蟹|排骨|腿|肠|驼|马奶|全席|大宴|锅庄|烤|卤|腊/;
const SOUP_RE = /汤|羹|粥|茶/;
const WINE_RE = /酒/;
const DISH_TAGS = new Set(["菜品", "宴席", "名菜", "素斋", "素", "荤"]);

const tagsOf = (item) => (Array.isArray(item?.tags) ? item.tags : []);
const isFood = (item) => item?.category === "food" || item?.category === "drink" || tagsOf(item).some((t) => t === "食品" || DISH_TAGS.has(t) || WINE_TAGS.includes(t));

// 锦囊里归哪一类：丹药 / 荤膳 / 素膳 / 羹汤 / 酒
// 优先认显式酒标签（WINE_TAGS）与饮品类，再避开带菜品元数据或荤汤名眼的菜肴（如「药酒煨血肠」），最后才按名含「酒」兜底。
export function satchelKind(item) {
  if (!item || typeof item !== "object") return null;
  const name = String(item.name || "");
  const tags = tagsOf(item);
  if (tags.some((t) => WINE_TAGS.includes(t))) return "酒";
  if (item.category === "drink" && WINE_RE.test(name)) return "酒";
  const isExplicitDish = tags.some((t) => DISH_TAGS.has(t)) || Boolean(item.technique || item.flavor || item.flavorId || item.dishDesc);
  if (!isExplicitDish && !MEAT_RE.test(name) && !SOUP_RE.test(name) && WINE_RE.test(name)) return "酒";
  if (!isFood(item)) return "丹药";
  if (tags.includes("素斋") || tags.includes("素")) return SOUP_RE.test(name) ? "羹汤" : "素膳";
  if (SOUP_RE.test(name)) return "羹汤";
  return MEAT_RE.test(name) || tags.includes("荤") ? "荤膳" : "素膳";
}

export const SATCHEL_TABS = Object.freeze(["丹药", "膳食"]);
export const tabOfKind = (kind) => (kind === "丹药" ? "丹药" : "膳食");

// 丹毒：已服 dose 颗后再服一颗的效力倍率
export function pillScale(dose = 0) {
  if (dose >= BATTLE_TUNE.pillNullFromDose) return 0;
  if (dose >= BATTLE_TUNE.pillHalfFromDose) return 0.5;
  return 1;
}

// 一件物件吃下去的效果（已按丹毒折算）
export function satchelEffect(item, { dose = 0 } = {}) {
  const c = item?.consumable || {};
  const kind = satchelKind(item);
  const scale = kind === "丹药" ? pillScale(dose) : 1;
  return {
    kind,
    hpRestore: (Number(c.hpRestore) || 0) * scale,
    energyRestore: Math.round((Number(c.energyRestore) || 0) * scale),
    dispel: !!(c.dispel || c.dispelAll) && scale > 0,
    dispelMarks: !!c.dispelAll && scale > 0,
    armRebirth: !!c.rebirthOnce && scale > 0,
    bellyCost: BATTLE_TUNE.bellyCost[kind] ?? 0,
    heartFire: BATTLE_TUNE.heartFireGain[kind] || 0,
    qiluanChance: kind === "酒" ? BATTLE_TUNE.wineQiluanChance : 0,
    scale,
  };
}

// 能不能吃：腹余够不够、丹毒是否已到无效
export function canTake(item, { bellyUsed = 0, dose = 0 } = {}) {
  const eff = satchelEffect(item, { dose });
  if (eff.kind !== "丹药" && bellyUsed + eff.bellyCost > BATTLE_TUNE.bellyPerUnit + 1e-9) return { ok: false, reason: "腹中再无余地", eff };
  if (eff.kind === "丹药" && eff.scale === 0) return { ok: false, reason: "丹毒已深，再服无效", eff };
  return { ok: true, reason: "", eff };
}

// 锦囊清单：按页签分组，每件带数量、效果预估、能否吃
export function satchelView(playerInv, usedItems = [], { bellyUsed = 0, pillDose = {} } = {}) {
  const counts = new Map();
  for (const it of playerInv || []) {
    if (!it || typeof it !== "object" || !isBattleUsableConsumable(it.consumable)) continue;
    const cur = counts.get(it.name) || { item: it, total: 0 };
    cur.total += 1;
    counts.set(it.name, cur);
  }
  for (const name of usedItems) if (counts.has(name)) counts.get(name).total -= 1;
  const tabs = Object.fromEntries(SATCHEL_TABS.map((t) => [t, []]));
  for (const { item, total } of counts.values()) {
    if (total <= 0) continue;
    const dose = pillDose[item.name] || 0;
    const gate = canTake(item, { bellyUsed, dose });
    tabs[tabOfKind(gate.eff.kind)].push({ item, total, ...gate });
  }
  return { tabs, bellyUsed, bellyMax: BATTLE_TUNE.bellyPerUnit };
}
