// 七维正态鉴定（设计稿《元朵朵重塑、当铺鉴定与浪漫CG演出总设》第二节，K5）。
// 未鉴定物只带一个隐藏底档 μ0（0~5）；鉴定时按玩家气运、悟性、智谋算出均值偏移与标准差，
// 用以物品 id 为种子的 Box-Muller 采一次，四舍五入钳到 0~5 即真品阶。同一件东西同一状态下结果恒定，
// 换个时辰、读档重来都一样，不能靠反复读档刷档。全程 seededRand，零裸调 Math.random。
// 元朵朵《少主真眼》只按特质 id 认（cp_duoduo_true_eye），不 import 支线文件。
import { seededRand } from "../../../utils/seededRandom.js";
import { CATALOG_INDEX, makeNamedItem } from "../../data/items/catalog.js";
import { COMPANION_PERKS } from "../../data/character/perks.js";
import { getActiveCompanionPerks } from "../character/perks.js";

export const QUALITY = Object.freeze(["白", "绿", "蓝", "紫", "橙", "红"]);
export const TRUE_EYE_PERK = "cp_duoduo_true_eye";

const num = (v, d = 5) => (Number.isFinite(Number(v)) ? Number(v) : d);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** 综合七维鉴定力 S = 0.45 气运 + 0.30 悟性 + 0.25 智谋（0~10，基准 5） */
// 七维可以靠装备抬过 10，但鉴定力按稿钳在 0~10：装备只帮到顶，不能把均值推出速查表（Devin Review，PR 1003）
export function appraisalPower(special = {}) {
  return clamp(0.45 * num(special.气运) + 0.30 * num(special.悟性) + 0.25 * num(special.智谋), 0, 10);
}

/** 均值偏移与标准差：真眼在队时均值再抬 0.85、标准差再收 0.15，标准差钳在 0.65~1.35 */
export function appraisalParams(special = {}, { trueEye = false } = {}) {
  const S = appraisalPower(special);
  const shift = (S - 5) * 0.18 + (trueEye ? 0.85 : 0);
  const sharp = clamp((num(special.悟性) + num(special.智谋)) / 2, 0, 10);
  const sigma = clamp(1.15 - (sharp - 5) * 0.06 - (trueEye ? 0.15 : 0), 0.65, 1.35);
  return { S, shift, sigma };
}

/**
 * 玩家队里有没有《少主真眼》。走同伴特质的同一套解析（出战与替补两人、按支线旗标认分支），
 * 不另认一份：X7（PR 997）在特质表里登记 cp_duoduo_true_eye 并在第一段支线结算时落旗标，
 * 这里就自动生效；特质表里还没有这一条时一律为 false（Devin Review，PR 1003）。
 */
export function hasTrueEye(state = {}) {
  const def = COMPANION_PERKS.find((p) => p.id === TRUE_EYE_PERK);
  if (!def) return false;
  const flags = Object.fromEntries((state?.flags || []).map((f) => [f, true]));
  if (getActiveCompanionPerks(state?.companionState || {}, flags).some((p) => p.id === TRUE_EYE_PERK)) return true;
  // 真眼若登记成不属于 base / branchA / branchB 的第四档：同伴在队、旗标已落即生效
  const inParty = getActiveCompanionPerks(state?.companionState || {}, {}).some((p) => p.companionId === def.companionId);
  return inParty && (!def.requiresFlag || Boolean(flags[def.requiresFlag]));
}

function gaussian(rng) {
  const u = Math.max(1e-9, rng());
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** 鉴出的真品阶下标（0~5）：种子只认物品 id，与鉴定次数、时辰无关 */
export function appraiseTier(item, special = {}, { trueEye = false } = {}) {
  const mu0 = num(item?.appraisalSpec?.hiddenTier, 2);
  const { shift, sigma } = appraisalParams(special, { trueEye });
  const z = gaussian(seededRand(0, `鉴定·${item?.id || item?.name || ""}`));
  return clamp(Math.round(mu0 + shift + z * sigma), 0, 5);
}

// 出货池 → 名录品类：鉴出后的真品从名录里按品类、品阶挑一件实打实的具名货（数值、词条全按名录）
const POOL_CATEGORIES = Object.freeze({
  antique_gear: ["weapon", "armor"],
  jade_accessory: ["accessory"],
  curio_misc: ["misc"],
  skill_fragment: ["misc"],
});
// 证据、证物、凭证、印信、地契、账册、情报、地图类也不出：伪造地契样本能顶老土司密门的悟性检定，
// 印信令牌能开势力门禁（Devin Review，PR 1003）
const NOT_LOOT_TAGS = new Set(["任务", "信物", "钥匙", "镇店", "秘籍", "令牌", "证据", "证物", "凭证", "印信", "地契", "账册", "情报", "地图", "图谱", "权柄"]);
const CANDIDATES = (() => {
  const out = {};
  for (const [name, e] of Object.entries(CATALOG_INDEX)) {
    if (!e?.category || !e?.quality || e.noShopRandom || e.scrollId || e.uniqueArtifact || e.unsellable || e.questProp) continue;
    // 任务要件、信物、钥匙、镇店货不进当铺盲盒：转经铜钥之类拿去能顶任务门锁（Devin Review，PR 1003）
    if ((e.tags || []).some((t) => NOT_LOOT_TAGS.has(t))) continue;
    (out[`${e.category}|${e.quality}`] ||= []).push(name);
  }
  for (const k of Object.keys(out)) out[k].sort();
  return out;
})();

/** 按出货池与真品阶挑名录里的一件；该档没有货就往下一档找，保证挑得出 */
export function realizeAppraised(item, tier) {
  const cats = POOL_CATEGORIES[item?.appraisalSpec?.poolKind] || POOL_CATEGORIES.curio_misc;
  const rng = seededRand(tier, `鉴定出货·${item?.id || ""}`);
  for (let t = tier; t >= 0; t--) {
    const pool = cats.flatMap((c) => CANDIDATES[`${c}|${QUALITY[t]}`] || []);
    if (!pool.length) continue;
    const named = makeNamedItem(pool[Math.floor(rng() * pool.length) % pool.length]);
    if (named) return { ...named, id: `${item.id}_ok`, appraisedFrom: item.name, ...(item.appraisalSpec?.origin ? { origin: item.appraisalSpec.origin } : {}) };
  }
  return null;
}

/** 鉴定一件：返回 { tier, quality, item }，item 是可直接换进背包的真品 */
export function appraiseItem(item, special = {}, opts = {}) {
  if (!item?.unidentified) return null;
  const tier = appraiseTier(item, special, opts);
  const real = realizeAppraised(item, tier);
  return real ? { tier, quality: QUALITY[tier], item: real } : null;
}

// ── 当铺绝当盲盒：各城当铺每日 2~4 件死当无主货，只给外观名与盲价 ─────────────────────────
// 各类绝当可能带的来历标签：命中元朵朵的心头好（DUODUO_FAVORITE_TAGS）才可能被她看上（稿 2.4）
const BLIND_KINDS = Object.freeze([
  { poolKind: "antique_gear", name: "蒙尘旧兵", base: 2.0, tags: ["故事旧物", "巧工机括"] },
  { poolKind: "jade_accessory", name: "缠线旧玉", base: 2.2, tags: ["文化孤品", "西域奇珍"] },
  { poolKind: "curio_misc", name: "封口旧匣", base: 1.8, tags: ["巧工机括", "故事旧物"] },
]);
export const DUODUO_FAVORITE_TAGS = Object.freeze(["西域奇珍", "文化孤品", "巧工机括", "故事旧物"]);
const COVET_CHANCE = Object.freeze({ 2: 0.20, 3: 0.30, 4: 0.40, 5: 0.45 });

/**
 * 「本小姐看上了，顺走！」（稿 2.4）：真眼在队、鉴出蓝及以上、带她心头好的来历标签、没被玩家锁定、不是任务要件时，
 * 按品阶给定概率判一次；种子只认物品 id，同一件东西反复读档也是同一个结果。
 */
export function duoduoCovets(item, tier, { trueEye = false } = {}) {
  if (!trueEye || !(tier >= 2)) return false;
  const spec = item?.appraisalSpec || {};
  if (spec.lockedByPlayer || item?.questProp) return false;
  if (!(spec.storyTags || []).some((t) => DUODUO_FAVORITE_TAGS.includes(t))) return false;
  return seededRand(tier, `朵朵看上·${item?.id || ""}`)() < (COVET_CHANCE[tier] || 0);
}
export const APPRAISAL_FEE = 2;

/** 某城当铺某日的绝当盲盒。priceMul 是银根倍率（finance.js 的局势），由调用方传入 */
export function pawnBlindBoxes(district, day, { priceMul = 1 } = {}) {
  if (!district) return [];
  const rng = seededRand(Number(day) || 0, `绝当盲盒·${district}`);
  const count = 2 + Math.floor(rng() * 3);
  return Array.from({ length: count }, (_, i) => {
    const k = BLIND_KINDS[Math.floor(rng() * BLIND_KINDS.length) % BLIND_KINDS.length];
    const hiddenTier = Math.round((k.base + (rng() - 0.5) * 1.6) * 10) / 10;
    const storyTags = rng() < 0.5 ? [k.tags[Math.floor(rng() * k.tags.length) % k.tags.length]] : [];
    const price = Math.max(5, Math.round((18 + hiddenTier * 14) * priceMul));
    return {
      id: `unid_${district}_${day}_${i}`, name: k.name, category: "misc", quality: "白", unidentified: true,
      appraisalSpec: { hiddenTier, poolKind: k.poolKind, region: district, storyTags, origin: `${district}当铺·绝当盲盒`, lockedByPlayer: false },
      sellPrice: Math.max(1, Math.round(price / 3)), buyPrice: price,
    };
  });
}
