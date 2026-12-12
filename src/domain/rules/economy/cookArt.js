// COOK-3 灶艺：技法练功树、味型、五项加权评分、厨武合一、集锅里程碑。
// 数值与解锁全由这里的纯函数确定性算死；说书人只写菜，不碰分数（结算与旁白零耦合）。
// 灶艺账记在 varTree.世界.灶艺：{ techUses, flavorUses, techs, flavors, potDay, potToday, cooked }。
// 五项评分沿用西蜀豆花庄：外功 30% + 内功 20% + 技法难度 20% + 食材配合 20% + 炊具 10%。
import {
  BASE_FLAVOR_IDS, BASE_TECHNIQUE_IDS, COOKWARE, FLAVORS, FLAVOR_BY_ID, TECHNIQUES, cookwareFoundFlag,
} from "./cooking.js";
import { freshnessOf, pouchZoneOf } from "./pouch.js";
import { CULINARY_ART_KEYS, techniqueArtKeys } from "../kitchen/culinaryArts.js";
import { aggregateCulinaryArtCookMods, readManuals } from "../kitchen/culinaryManuals.js";
import { DISH_TIERS } from "../../data/items/tierNames.js";
import { cookPartsV2 } from "../kitchen/kitchenMartial.js";

export const POT_DAILY_CAP = 15;
export const POT_PER_DISH = [3, 5];
const TECH_BASE = { 炖: 40, 炒: 55, 烤: 55, 腌: 50, 蒸: 70 };
const COOKWARE_GRADE = { 白: 0, 绿: 5, 蓝: 10, 紫: 15, 橙: 15, 红: 15 };
// 灶上评分六档（label 是档 id，显示名见 domain/data/items/tierNames.js 的 dishTierName）：
// 旧四档分界 45/65/85 不动，两头各拆一档——0–29 劣品、95 以上仙品。
export const SCORE_TIERS = Object.freeze(DISH_TIERS.map((t) => Object.freeze({ min: t.min, label: t.id })));
export const COOKWARE_MILESTONES = Object.freeze([
  { count: 5, flag: "cook_milestone_5", label: "识火眼力", desc: "下锅前就看得出这锅能得几分" },
  { count: 10, flag: "cook_milestone_10", label: "行灶老手", desc: "野外起灶评分 +5" },
  { count: 18, flag: "cook_milestone_18", label: "西蜀灶王", desc: "集齐十八口锅的称号" },
]);

const clamp = (n, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, n));

// ── 灶艺账 ──────────────────────────────────────────────────────────────
export function cookLedgerOf(state) {
  const raw = state?.varTree?.世界?.灶艺 || {};
  return {
    // 先铺原始键：踢馆/余味星等并入同树的账键不在白名单内，漏带则下一道菜落账时整棵覆盖抹掉（Review 0001）
    ...raw,
    techUses: raw.techUses || {}, flavorUses: raw.flavorUses || {},
    techs: raw.techs || [], flavors: raw.flavors || [],
    potDay: raw.potDay ?? null, potToday: raw.potToday || 0, cooked: raw.cooked || 0,
    // KITCHEN-1：厨中十一艺与待反哺清单并入同一棵 世界.灶艺（新键，旧档无字段兜底不炸）
    arts: raw.arts && typeof raw.arts === "object" ? raw.arts : null,
    待反哺: Array.isArray(raw.待反哺) ? raw.待反哺 : [],
    // COOK-4：包浆与私房谱同账携带——漏带则每道菜从零起，包浆永不积累、私谱永不复刻（Review 修）
    patina: raw.patina && typeof raw.patina === "object" ? raw.patina : {},
    privateRecipes: Array.isArray(raw.privateRecipes) ? raw.privateRecipes : [],
    unlockedRecipes: Array.isArray(raw.unlockedRecipes) ? raw.unlockedRecipes : [],
    // 出菜流水（任务段级 requiresCook 闸判据）：{ seq, name, district, inner, time, score }，FIFO 20。
    dishes: Array.isArray(raw.dishes) ? raw.dishes : [],
    // 单调序号（只增）：FIFO 挤位不改号——段闸按 seq > cookMark 判定，满额流水不会软锁。
    dishSeq: Number.isFinite(raw.dishSeq) ? raw.dishSeq : 0,
    // COOK-12：已学厨艺功法（ART 编号），旧档缺省空数组
    manuals: readManuals(raw),
  };
}

// 记一道真实出菜（纯）：段级「在 X 地做过菜」闸的唯一判据——不到场不开灶，账上就不会有这笔。
export const COOK_DISHES_CAP = 20;
export function recordDishEntry(ledger, entry) {
  if (!entry?.district) return ledger;
  const dishSeq = (Number.isFinite(ledger.dishSeq) ? ledger.dishSeq : 0) + 1;
  const dishes = [...(ledger.dishes || []), { ...entry, seq: dishSeq }].slice(-COOK_DISHES_CAP);
  return { ...ledger, dishes, dishSeq };
}

export const knownTechniques = (ledger) => [...new Set([...BASE_TECHNIQUE_IDS, ...(ledger?.techs || [])])];
export const knownFlavors = (ledger) => [...new Set([...BASE_FLAVOR_IDS, ...(ledger?.flavors || [])])];

// 练功树进度：已到门槛、尚未学会的技法与味型
export function unlockProgress(ledger) {
  const tKnown = new Set(knownTechniques(ledger));
  const fKnown = new Set(knownFlavors(ledger));
  const tech = Object.values(TECHNIQUES)
    .filter((t) => t.from && !tKnown.has(t.id) && (ledger.techUses[t.from] || 0) >= t.need)
    .map((t) => t.id);
  const flavor = FLAVORS
    .filter((f) => f.from && !fKnown.has(f.id) && (ledger.flavorUses[f.from] || 0) >= f.need)
    .map((f) => f.id);
  return { tech, flavor };
}

// 下一步还差几次：给灶房界面写「再用炖 2 次可学煨」
export function nextUnlocks(ledger) {
  const tKnown = new Set(knownTechniques(ledger));
  const fKnown = new Set(knownFlavors(ledger));
  return {
    tech: Object.values(TECHNIQUES).filter((t) => t.from && !tKnown.has(t.id) && tKnown.has(t.from))
      .map((t) => ({ id: t.id, from: t.from, left: Math.max(0, t.need - (ledger.techUses[t.from] || 0)) })),
    flavor: FLAVORS.filter((f) => f.from && !fKnown.has(f.id) && fKnown.has(f.from))
      .map((f) => ({ id: f.id, name: f.name, from: FLAVOR_BY_ID[f.from].name, left: Math.max(0, f.need - (ledger.flavorUses[f.from] || 0)) })),
  };
}

// 味型判定：会这个味型，且核心调料都在料槽里，才算调出了这个味
export function judgeFlavor(flavorId, materials, ledger) {
  const fl = FLAVOR_BY_ID[flavorId];
  if (!fl || !knownFlavors(ledger).includes(flavorId)) return null;
  return fl.requires.every((r) => (materials || []).includes(r)) ? flavorId : null;
}

// ── 五项加权评分 ────────────────────────────────────────────────────────
// 外功：体魄、身法（各 0–10）折百，再加这门技法的熟练（每用一次 +2）；内功：根骨、悟性折百。
// 食材配合：成谱 +20、调出味型 +10、鱼釜配鱼料 +鱼类配合度；不新鲜每样 −15、馊了每样 −30。
// martialDims（PR C1）：传入 v2 十八功时外功/内功两项直接读十八功，不再读十一艺或七维；practiceKeys 为前哨合并后的练功键
export function cookScore({ special = {}, ledger, techniqueId, cookware, items = [], recipe = null, flavorId = null, day = 0, synergyBonus = 0, martialDims = null, practiceKeys = null }) {
  const sp = (k) => Math.max(0, Number(special?.[k]) || 0);
  const uses = ledger?.techUses?.[techniqueId] || 0;
  // COOK-12 厨艺功法修正（账本里没学过功法时全为空，评分逐分不变）
  const mods = aggregateCulinaryArtCookMods(ledger?.manuals);
  // KITCHEN-1 修订①：外功/内功两项改读厨中十一艺（ledger.arts，cookLedgerOf 同树读出）。
  // 外功 = 该技法师承对口艺的均值 + 技法熟练（每用一次 +2）；内功 = 十一艺内功一艺。
  // 旧档无十一艺（ledger.arts 为 null）逐分回落原七维算法——迁移前存档评分逐字不变。
  const arts = ledger?.arts && typeof ledger.arts === "object" ? ledger.arts : null;
  let external, internal;
  if (martialDims) {
    ({ external, internal } = cookPartsV2(martialDims, techniqueId, uses, practiceKeys));
  } else if (arts) {
    // 技法无对口外艺（炖蒸一类纯内功活）时取全部外艺均值——否则外功归零断崖（Review 修）
    let keys = techniqueArtKeys(techniqueId).filter((k) => k !== "内功");
    if (!keys.length) keys = CULINARY_ART_KEYS.filter((k) => k !== "内功");
    const mean = keys.reduce((acc, k) => acc + (Number(arts[k]) || 0), 0) / keys.length;
    external = clamp(mean + uses * 2);
    internal = clamp(Number(arts.内功) || 0);
  } else {
    external = clamp((sp("体魄") + sp("身法")) * 5 + uses * 2);
    internal = clamp((sp("根骨") + sp("悟性")) * 5);
  }
  external = clamp(external + (mods.external || 0));
  internal = clamp(internal + (mods.internal || 0));
  const tech = TECHNIQUES[techniqueId];
  const difficulty = TECH_BASE[techniqueId] ?? clamp(40 + Math.round((tech?.unlock || 0) * 1.2), 0, 85);
  let synergy = 60 + (recipe ? 20 : 0) + (flavorId ? 10 : 0);
  if (cookware?.fishAffinity && items.some((it) => pouchZoneOf(it) === "鱼")) synergy += cookware.fishAffinity;
  for (const [zone, bonus] of Object.entries(mods.synergyFor || {})) if (items.some((it) => pouchZoneOf(it) === zone)) synergy += bonus;
  if (mods.synergyMultiSeasoning && items.filter((it) => pouchZoneOf(it) === "调料").length >= 3) synergy += mods.synergyMultiSeasoning;
  for (const it of items) {
    const f = freshnessOf(it, day, mods.freshDays);
    if (f.state === "不新鲜") synergy -= 15;
    if (f.state === "馊了") synergy -= 30;
    if (f.aging?.scoreBonus > 0) synergy += f.aging.scoreBonus;
  }
  // COOK-4 锅气包浆：配合度加成作为可选输入在钳制前并入、参与 total 加权——
  // 后补改 parts 不重算 total 的假生效口径已废（Review 修）。缺省 0，旧调用逐分不变。
  synergy = clamp(synergy + (Number(synergyBonus) || 0) + (mods.synergy || 0));
  const pot = clamp(((COOKWARE_GRADE[cookware?.quality] ?? 0) / 15) * 100);
  const weighted = Math.round(0.30 * external + 0.20 * internal + 0.20 * difficulty + 0.20 * synergy + 0.10 * pot);
  // 功法的技法/味型加点直接加在总分上，保底取最高（天烹归元诀：普通食材下锅保底 80）
  const total = Math.max(weighted + (mods.techBonus?.[techniqueId] || 0) + (flavorId ? mods.flavorBonus?.[flavorId] || 0 : 0), mods.floor || 0);
  return { total: clamp(total), parts: { external, internal, difficulty, synergy, pot } };
}

export const scoreTier = (score) => SCORE_TIERS.find((t) => score >= t.min) || SCORE_TIERS[SCORE_TIERS.length - 1];

// ── 厨武合一：片、串、颠这类技法每道给潜能 3–5，每日上限 15 ───────────────
export function potGainFor(techniqueId, ledger, day, rng = Math.random) {
  if (!TECHNIQUES[techniqueId]?.train) return 0;
  const usedToday = ledger.potDay === day ? ledger.potToday : 0;
  const room = Math.max(0, POT_DAILY_CAP - usedToday);
  const roll = POT_PER_DISH[0] + Math.floor(rng() * (POT_PER_DISH[1] - POT_PER_DISH[0] + 1));
  return Math.min(room, roll);
}

// 做完一道菜后的灶艺账：记一次技法与味型、累计潜能，并结算练功树新解锁
export function recordCook(ledger, { techniqueId, flavorId = null, day, potGain = 0 }) {
  const next = {
    ...ledger,
    techUses: { ...ledger.techUses, [techniqueId]: (ledger.techUses[techniqueId] || 0) + 1 },
    flavorUses: flavorId ? { ...ledger.flavorUses, [flavorId]: (ledger.flavorUses[flavorId] || 0) + 1 } : ledger.flavorUses,
    potDay: day,
    potToday: (ledger.potDay === day ? ledger.potToday : 0) + potGain,
    cooked: ledger.cooked + 1,
  };
  const unlocked = unlockProgress(next);
  next.techs = [...new Set([...next.techs, ...unlocked.tech])];
  next.flavors = [...new Set([...next.flavors, ...unlocked.flavor])];
  return { ledger: next, unlocked };
}

export const withCookLedger = (ledger) => (prev) => {
  const world = prev?.世界 || {};
  return { ...(prev || {}), 世界: { ...world, 灶艺: ledger } };
};

// ── 集锅里程碑 ──────────────────────────────────────────────────────────
// 得过几口锅：灶房自带的旧铁锅算一口，其余按 cookware_found_ 旗数
export function cookwareCollected(flags = []) {
  const set = new Set(flags || []);
  return COOKWARE.filter((c) => c.default || set.has(cookwareFoundFlag(c.id))).length;
}

export function reachedMilestones(flags = []) {
  const n = cookwareCollected(flags);
  const have = new Set(flags || []);
  return COOKWARE_MILESTONES.filter((m) => n >= m.count && !have.has(m.flag));
}

export const hasFireEye = (flags = []) => (flags || []).includes(COOKWARE_MILESTONES[0].flag);

// ── 溪边小屋储物架：放架上的料坏得慢三倍 ────────────────────────────────
// 上架时记 shelvedDay；取下时把在架上的天数只按三分之一算进年龄（把 bornDay 往后推三分之二）。
export function shelveItem(item, day) {
  if (typeof item !== "object" || !item || item.perishable === false || !Number.isFinite(Number(item.bornDay))) return item;
  return { ...item, shelvedDay: day };
}

export function unshelveItem(item, day) {
  if (typeof item !== "object" || !item || !Number.isFinite(Number(item.shelvedDay))) return item;
  const { shelvedDay, ...rest } = item;
  const onShelf = Math.max(0, (Number(day) || 0) - shelvedDay);
  // bornDay 后推向上取整（向有利保鲜方向）：在架天数只按三分之一计龄，零头让给玩家——
  // floor 会让有效年龄偏大、5 天架存的鲜鱼早一天转档不新鲜（Review 修）。
  return { ...rest, bornDay: Number(rest.bornDay) + Math.ceil((onShelf * 2) / 3) };
}
