// COOK-4 AI 自由造物、四档造菜与私房菜谱（设计稿 4.3）——全确定性纯函数，零 AI 依赖。
// 铁律：AI 只赋名与来历文字（⟦⟧ 后台补写），数值/品阶/估值全由本模块确定性掷出；
// 模板名直存背包永可玩，AI 掉线零阻塞。零年龄、零预制玩家可见正文。

import { CATALOG_INDEX } from "../../data/items/catalog.js";
import { cookScore } from "./cookArt.js";
import { FLAVORS } from "./cooking.js";
import { freshnessOf } from "./pouch.js";
import { spoiledCountOf, isDeliberateDarkCook } from "./spoilage.js";
import { createAngryState } from "../combat/stealSystem.js";
import { markNpcAsKnown } from "../npc/npcAwareness.js";
import { aggregateCulinaryArtCookMods } from "../kitchen/culinaryManuals.js";

const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));

// ── 域一：12 套奇珍母版 ────────────────────────────────────────────────
// 每套锁分区（食材袋归区）、味觉标签、保鲜天数。模板名即背包里的物件名，
// AI 赋魂只换显示名与来历文字，母版指纹不变。
export const TREASURE_TEMPLATES = Object.freeze([
  { id: "wild_beast", name: "荒野兽肉", zone: "肉", tasteTags: ["腥鲜", "厚实"], shelfDays: 2, flavorHint: "家常" },
  { id: "wild_fowl", name: "山林珍禽", zone: "肉", tasteTags: ["细嫩", "鲜甜"], shelfDays: 2, flavorHint: "鲜香" },
  { id: "ice_fish", name: "冰湖珍鱼", zone: "鱼", tasteTags: ["清甜", "嫩滑"], shelfDays: 2, flavorHint: "清淡" },
  { id: "cliff_mushroom", name: "绝壁山菌", zone: "菜", tasteTags: ["浓郁", "回甘"], shelfDays: 4, flavorHint: "鲜香" },
  { id: "wild_greens", name: "山野时蔬", zone: "菜", tasteTags: ["清爽", "微苦"], shelfDays: 4, flavorHint: "清淡" },
  { id: "mystic_fruit", name: "秘境灵果", zone: "菜", tasteTags: ["蜜甜", "异香"], shelfDays: 7, flavorHint: "甜" },
  { id: "exotic_spice", name: "异域奇香", zone: "调料", tasteTags: ["辛烈", "窜鼻"], shelfDays: null, flavorHint: "麻辣" },
  { id: "mystic_salt", name: "秘境矿盐", zone: "调料", tasteTags: ["咸鲜", "矿物"], shelfDays: null, flavorHint: "鲜香" },
  { id: "highland_butter", name: "高原奶酥", zone: "其他", tasteTags: ["醇厚", "奶香"], shelfDays: 5, flavorHint: "甜" },
  { id: "aged_brew", name: "古窖陈酿", zone: "其他", tasteTags: ["醇烈", "回甜"], shelfDays: null, flavorHint: "家常" },
  { id: "venom_oddity", name: "剧毒怪料", zone: "其他", tasteTags: ["麻痹", "苦腥"], shelfDays: 3, flavorHint: null, toxic: 60 },
  { id: "otherworld_junk", name: "异界杂物", zone: "其他", tasteTags: ["诡谲", "难辨"], shelfDays: null, flavorHint: null },
]);
export const TREASURE_BY_ID = Object.freeze(Object.fromEntries(TREASURE_TEMPLATES.map((t) => [t.id, t])));

const QUALITY_LADDER = ["绿", "蓝", "紫", "橙", "红"];

// rollTreasure：确定性掷品阶（绿-红）与星级（1-5），估值由品阶星级定。
// rng 必须由调用方注入（种子化），纯函数零副作用。
export function rollTreasure(templateId, rng = Math.random) {
  const tpl = TREASURE_BY_ID[templateId];
  if (!tpl) throw new Error(`母版不存在：${templateId}`);
  const qIdx = Math.min(QUALITY_LADDER.length - 1, Math.floor(rng() * 5));
  const stars = 1 + Math.floor(rng() * 5);
  const quality = QUALITY_LADDER[qIdx];
  return {
    name: `${tpl.name}★${stars}`,
    category: "misc",
    quality,
    tags: ["食材", tpl.zone === "其他" ? "奇珍" : tpl.zone, "奇珍", ...tpl.tasteTags],
    treasureId: tpl.id,
    stars,
    appraisedValue: (qIdx + 2) * stars * 8,
    desc: `${tpl.name}，${"★".repeat(stars)}奇珍。`,
    ...(tpl.shelfDays != null ? { shelfDays: tpl.shelfDays } : {}),
    ...(tpl.toxic ? { toxic: tpl.toxic } : {}),
  };
}

// applyTreasureSoul：AI 后台赋魂只换显示名与来历/口感/火候文字。
// 数值字段（品阶/星级/估值/保鲜/毒性/母版指纹）一律不动——赋魂失败的调用方不传本函数即可。
export function applyTreasureSoul(item, soul = {}) {
  if (!item || typeof item !== "object") return item;
  const name = typeof soul.name === "string" && soul.name.trim() && soul.name.length <= 8 ? soul.name.trim() : null;
  if (!name) return item; // 无名/超长/空：零状态变化，模板名永可玩
  const out = { ...item, name, soulNamed: true };
  if (typeof soul.origin === "string" && soul.origin.trim()) out.soulOrigin = soul.origin.trim();
  if (typeof soul.taste === "string" && soul.taste.trim()) out.soulTaste = soul.taste.trim();
  if (typeof soul.heat === "string" && soul.heat.trim()) out.soulHeat = soul.heat.trim();
  // 数值不变量硬守：逐项照抄，任何注入不得染指
  for (const k of ["quality", "stars", "appraisedValue", "treasureId", "shelfDays", "toxic", "category", "tags"]) {
    if (item[k] !== undefined) out[k] = item[k];
  }
  return out;
}

// dedupeTreasureName：运行时撞名守卫——赋魂名撞名录/任务物时加产地前缀，再撞加星数尾注。
export function dedupeTreasureName(name, { district = "", stars = 0, extraNames = [] } = {}) {
  if (typeof name !== "string" || !name) return name;
  const taken = (n) => !!CATALOG_INDEX[n] || extraNames.includes(n);
  if (!taken(name)) return name;
  const withDistrict = district ? `${district}${name}` : `${name}·异`;
  if (!taken(withDistrict)) return withDistrict;
  return `${withDistrict}·${stars || 1}星`;
}

// ── 域二：四档自由造菜物理裁判 ─────────────────────────────────────────
// 名菜成谱：命中菜谱或私房指纹；即兴佳肴：总分 ≥65；奇味邪道：邪道词条命中且压得住；
// 黑暗料理：馊料主用/毒无压/味型相克/总分 <35。
export const EVIL_TROPES = Object.freeze([
  { id: "fire_heart", name: "烈火攻心", needs: ["辛烈"], techniqueAny: ["爆", "烤", "燎", "炒"], desc: "猛火烈性直攻心脉" },
  { id: "poison_counter", name: "以毒攻毒", needs: ["苦腥"], requiresToxic: true, desc: "毒物互克，险中求活" },
  { id: "drunken_fist", name: "醉拳上身", needs: ["醇烈"], desc: "酒气入膳，吃了走路打摆" },
  { id: "ice_fire", name: "冰火两重天", needs: ["清甜"], needsHot: true, desc: "冰口热喉两极交煎" },
  { id: "venom_fresh", name: "以毒炼鲜", requiresToxic: true, needsUmami: true, desc: "毒淬出的诡鲜" },
]);

const FLAVOR_CLASH = new Set([["甜", "麻辣"].join("|"), ["麻辣", "甜"].join("|"), ["清淡", "红油"].join("|"), ["红油", "清淡"].join("|")]);

// 压毒：内功（根骨+悟性折半）+ 技法熟练压住毒性，毒料毒性超压不住则黑暗料理。
export function poisonControlOf({ special = {}, ledger, techniqueId }) {
  const sp = (k) => Math.max(0, Number(special?.[k]) || 0);
  const uses = ledger?.techUses?.[techniqueId] || 0;
  // COOK-12：冰火同炉镇心诀等功法抬高邪道/毒料压制值
  return clamp(Math.round((sp("根骨") + sp("悟性")) * 2.5 + uses * 3) + (aggregateCulinaryArtCookMods(ledger?.manuals).darkSuppress || 0));
}

export function judgeFreestyleCook({
  special = {}, ledger = null, techniqueId = "炖", cookware = null,
  items = [], recipe = null, flavorId = null, day = 0, synergyBonus = 0, martialDims = null, practiceKeys = null,
} = {}) {
  // synergyBonus（包浆/奇书配合加成）必须落进 parts 与 total——调用方 scoreInput 传了
  // 而此处吞掉会让菜账存「加分总分+没加分五维」的假账（Review 0002）。
  const score = cookScore({ special, ledger, techniqueId, cookware, items, recipe, flavorId, day, synergyBonus, martialDims, practiceKeys });
  const tech = techniqueId;
  const flavorsUsed = flavorId ? [FLAVORS.find((f) => f.id === flavorId)?.name].filter(Boolean) : [];
  const allTaste = items.flatMap((it) => (it?.tags || []).filter((t) => TREASURE_TEMPLATES.some((tp) => tp.tasteTags.includes(t))));
  const toxicLoad = items.reduce((s, it) => s + (Number(it?.toxic) || 0), 0);
  const spoiledCount = spoiledCountOf(items, day, aggregateCulinaryArtCookMods(ledger?.manuals).freshDays); // COOK-8 单一实现；COOK-12 保鲜延长同口径
  const control = poisonControlOf({ special, ledger, techniqueId: tech });

  // 邪道词条命中（确定性规则比对）
  const tropes = EVIL_TROPES.filter((tr) => {
    if (tr.requiresToxic && toxicLoad <= 0) return false;
    if (tr.needs && !tr.needs.some((n) => allTaste.includes(n))) return false;
    if (tr.techniqueAny && !tr.techniqueAny.includes(tech)) return false;
    if (tr.needsHot && !["爆", "烤", "炒", "煎", "炸", "燎"].includes(tech)) return false;
    if (tr.needsUmami && !allTaste.some((t) => ["腥鲜", "浓郁", "鲜甜", "细嫩"].includes(t))) return false;
    return true;
  }).map((t) => t.id);

  // 黑暗料理判定：馊料/毒压不住/味型相克/低分
  const clash = flavorsUsed.some((f) => items.some((it) => FLAVOR_CLASH.has(`${f}|${(it?.flavorHint || "")}`))) || false;
  const reasons = [];
  if (spoiledCount > 0 && spoiledCount >= items.length / 2) reasons.push("馊料过半");
  if (toxicLoad > control) reasons.push("毒压不住");
  if (clash) reasons.push("味型相克");
  if (score.total < 35) reasons.push("火候尽失");

  let tier;
  if (reasons.length) tier = "黑暗料理";
  else if (recipe) tier = "名菜成谱";
  else if (tropes.length && toxicLoad <= control && score.total >= 50) tier = "奇味邪道";
  else if (score.total >= 65) tier = "即兴佳肴";
  else tier = score.total >= 35 ? "寻常口味" : "黑暗料理";
  if (tier === "黑暗料理" && !reasons.length) reasons.push("火候尽失");

  // deliberateDark：馊料下锅事实（暗器/怪人知音管线消费——知音反转只管黑暗料理成品，故意与否入事实账）
  return { tier, score, tropes, reasons, toxicLoad, poisonControl: control, deliberateDark: isDeliberateDarkCook(items, day) };
}

// previewTier：识火眼力下锅前看档——同参纯函数，不耗料不改账。
export const previewTier = (args) => judgeFreestyleCook(args).tier;

// 邪道词条效果全映射现有状态槽/六维，零新字段
export const TROPE_EFFECTS = Object.freeze({
  fire_heart: { status: "气乱", chance: 0.3, note: "烈火攻心，气行岔道" },
  poison_counter: { status: "淬毒", chance: 0.25, cleanse: true, note: "以毒攻毒，余毒未清" },
  drunken_fist: { status: "昏厥点", chance: 0.2, note: "醉意上头，步履踉跄" },
  ice_fire: { status: "气乱", chance: 0.2, note: "冰火交煎，气机紊乱" },
  venom_fresh: { status: "淬毒", chance: 0.35, note: "毒鲜入喉，余毒潜藏" },
});

// ── 域三：锅气包浆 ─────────────────────────────────────────────────────
// 账挂灶艺账内（ledger.patina = { [cookwareKey]: { series, streak, level, fouled } }）。
// 同锅同系 80+ 连 5 道养出包浆；毒/黑暗料理串味暂停，刷锅或 3 道正经菜养回。
export const PATINA_STREAK_NEED = 5;
export const PATINA_RECOVER_NEED = 3;

export function patinaOf(ledger, cookwareName) {
  return ledger?.patina?.[cookwareName] || null;
}

// 同系：同味型、或同技法家族——from 链同根即同系（蒸/焯/灼/炖/煨皆水系，
// 爆/炝/煸/熘皆油系）；跨家族才断连（Review 修：蒸转焯不该清零）。
import { TECHNIQUES as TECH_TREE } from "./cooking.js";
// 水系/火系/油系按传热介质归宗：练功树里水传热从「炖」「蒸」双根练出、
// 火传热从「烤」「煎」、油传热从「炒」「炸」——双根同系（Review 修：蒸炖同源不断连）。
// 腌/卤/凉拌/片/串/颠不立系，各自为家（换手法即换系）。
const ROOT_MEDIUM = { 炖: "水", 蒸: "水", 烤: "火", 煎: "火", 炒: "油", 炸: "油" };
export function techniqueFamilyOf(techniqueId) {
  const seen = new Set();
  let cur = techniqueId;
  while (cur && TECH_TREE[cur]?.from && !seen.has(cur)) {
    seen.add(cur);
    cur = TECH_TREE[cur].from;
  }
  const root = cur || techniqueId;
  return ROOT_MEDIUM[root] || root;
}
export function sameSeries(ledger, cookwareName, { techniqueId, flavorId }) {
  const cur = patinaOf(ledger, cookwareName);
  if (!cur?.lastSeries) return true; // 首道不算串系
  if (flavorId && cur.lastSeries.flavorId === flavorId) return true;
  return techniqueFamilyOf(cur.lastSeries.techniqueId) === techniqueFamilyOf(techniqueId);
}

export function recordPatinaCook(ledger, { cookwareName, techniqueId, flavorId = null, score = 0, dark = false, toxic = false }) {
  if (!cookwareName) return ledger;
  const patina = { ...(ledger?.patina || {}) };
  const cur = patina[cookwareName] || { streak: 0, level: 0, fouled: false, recover: 0, lastSeries: null };
  const seriesSame = sameSeries(ledger, cookwareName, { techniqueId, flavorId });
  // COOK-12：十年老汤温养诀等功法降低养出包浆所需连胜（至少 2 道）
  const need = Math.max(2, PATINA_STREAK_NEED - (aggregateCulinaryArtCookMods(ledger?.manuals).patinaStreakCut || 0));
  let next = { ...cur, lastSeries: { techniqueId, flavorId } };

  if (dark || toxic) {
    // 串味：包浆暂停，需刷锅或正经菜养回
    next = { ...next, fouled: true, streak: 0, recover: 0 };
  } else if (cur.fouled) {
    const recover = cur.recover + 1;
    next = { ...next, recover, fouled: recover < PATINA_RECOVER_NEED };
    if (!next.fouled) next.recover = 0;
  } else if (seriesSame && score >= 80) {
    const streak = cur.streak + 1;
    next = { ...next, streak, level: streak >= need ? Math.min(3, cur.level + (streak === need ? 1 : streak % need === 0 ? 1 : 0)) : cur.level };
  } else if (!seriesSame || score < 80) {
    next = { ...next, streak: 0 }; // 串系或低分都断连——「连 5 道 80+」的连字不容掺水（Review 修），不串味但连击清零
  }
  patina[cookwareName] = next;
  return { ...(ledger || {}), patina };
}

// 刷锅：立即清串味，包浆等级降一（锅气散一半）
export function scrubPatina(ledger, cookwareName) {
  const cur = patinaOf(ledger, cookwareName);
  if (!cur) return ledger;
  return {
    ...(ledger || {}),
    patina: { ...(ledger.patina || {}), [cookwareName]: { ...cur, fouled: false, recover: 0, streak: 0, level: Math.max(0, cur.level - 1) } },
  };
}

// 包浆生效： level≥1 且未串味。按锅特化：陶炖罐十年老汤配合度+6、熟铁炒锅烈火油膜防串味豁免一次；
// 其余锅通用 +3 配合。金银错鼎满包浆（level 3）鼎鸣掉古方残页（确定性 rng 钩）。
export function patinaEffectOf(ledger, cookwareName, rng = null) {
  const cur = patinaOf(ledger, cookwareName);
  if (!cur || cur.fouled || cur.level < 1) return null;
  const effect = { synergyBonus: 3, level: cur.level };
  if (/陶炖罐/.test(cookwareName)) effect.synergyBonus = 6;
  if (/熟铁炒锅/.test(cookwareName)) effect.scorchGuard = true;
  if (/金银错鼎/.test(cookwareName) && cur.level >= 3 && rng && rng() < 0.2) {
    effect.dingResonance = true; // 调用方凭此确定性掉古方残页
  }
  return effect;
}

// ── 域四：私房菜立谱 ───────────────────────────────────────────────────
// 80+ 即兴/邪道可立谱，100 道上限。每条只存菜名/技法/味型/母版指纹（<200B）。
export const PRIVATE_RECIPE_CAP = 100;
export const PRIVATE_RECIPE_MIN_SCORE = 80;

// 母版指纹：料名+技法+味型的确定性签名（不含数值，跨档稳定）
export function recipeFingerprint({ items = [], techniqueId, flavorId = null }) {
  const names = items.map((it) => (typeof it === "string" ? it : it?.treasureId || it?.name)).filter(Boolean).sort();
  return `${techniqueId}|${flavorId || "-"}|${names.join("+")}`.slice(0, 190);
}

export function canRegisterPrivateRecipe(judgeResult) {
  return !!judgeResult && (judgeResult.tier === "即兴佳肴" || judgeResult.tier === "奇味邪道") && judgeResult.score.total >= PRIVATE_RECIPE_MIN_SCORE;
}

export function addPrivateRecipe(ledger, { name, items = [], techniqueId, flavorId = null, score = 0 }) {
  const list = [...(ledger?.privateRecipes || [])];
  if (list.length >= PRIVATE_RECIPE_CAP) return { ledger, added: false, reason: "谱满百道" };
  const fingerprint = recipeFingerprint({ items, techniqueId, flavorId });
  if (list.some((r) => r.fingerprint === fingerprint)) return { ledger, added: false, reason: "同谱已在" };
  if (list.some((r) => r.name === name)) return { ledger, added: false, reason: "菜名撞谱" };
  if (fingerprint.length >= 200) return { ledger, added: false, reason: "指纹超限" };
  const entry = { name, techniqueId, flavorId, fingerprint, score };
  return { ledger: { ...(ledger || {}), privateRecipes: [...list, entry] }, added: true, entry };
}

// matchPrivateRecipe：复刻命中 → 升名菜成谱档
export function matchPrivateRecipe(ledger, { items = [], techniqueId, flavorId = null }) {
  const fingerprint = recipeFingerprint({ items, techniqueId, flavorId });
  return (ledger?.privateRecipes || []).find((r) => r.fingerprint === fingerprint) || null;
}

// ── 域五：黑暗料理实战 ─────────────────────────────────────────────────
// 状态槽命中按毒性/恶心度定概率，全走现有四槽（气乱/麻穴/淬毒/昏厥点）。
export function darkDishPayload({ toxicLoad = 0, nausea = 0, rng = Math.random } = {}) {
  const hits = [];
  const p = (base) => clamp(base, 0, 95) / 100;
  if (toxicLoad > 0 && rng() < p(20 + toxicLoad / 2)) hits.push({ status: "淬毒", severity: Math.ceil(toxicLoad / 30) });
  if (nausea > 30 && rng() < p(nausea / 2)) hits.push({ status: "气乱" });
  if (nausea > 60 && rng() < p(nausea / 3)) hits.push({ status: "昏厥点" });
  if (toxicLoad > 80 && rng() < p(15)) hits.push({ status: "麻穴" });
  return { hits, edible: hits.length === 0 || toxicLoad < 40 };
}

// judgePoisonAttempt：投毒被察觉检定——智谋（悟性）vs 对方根骨+身法，确定性 rng 注入。
// 返回结构化事实：被察觉且对方够格 → 调用方接 lethal.js 生死战通道（本模块不新造）；
// 未被察觉 → 毒效走现有状态槽。结仇记账复用 anger.js recordNpcAttempt（调用方接线）。
export function judgePoisonAttempt({ actorWits = 0, targetRoot = 0, targetDodge = 0, targetCapable = false, rng = Math.random } = {}) {
  const edge = actorWits * 2 - (targetRoot + targetDodge);
  const detectChance = clamp(50 - edge, 5, 95) / 100;
  const detected = rng() < detectChance;
  return {
    detected,
    // 被识破且对方够格（有能力生死相搏）→ 生死战通道；不够格 → 结仇账
    lethalEligible: detected && targetCapable,
    grudgeOnly: detected && !targetCapable,
  };
}

// darkGiftOutcome：怪人知音反转——读 npc.culinary.weirdoDarkLover，缺省常人口径。
// 知音 +15~25，常人 -10（确定性 rng 注入区间）。
export function darkGiftOutcome(npc, { rng = Math.random } = {}) {
  const lover = !!npc?.culinary?.weirdoDarkLover;
  if (lover) {
    return { kind: "知音", affectionDelta: 15 + Math.floor(rng() * 11), reaction: "怪人知音" };
  }
  return { kind: "常人", affectionDelta: -10, reaction: "掩鼻皱眉" };
}

// ── 赠礼挂点：黑暗料理/毒料理送人 ──────────────────────────────────────
// 挂 exchange.giftNpc 的 { giftOutcome }（COOK-6 通道），不另造赠礼路。
// 形状与 plainGiftOutcome 一致：返回 null 放行普通赠礼，返回 FeatureResult 即接管。

// ── 赠礼挂点：黑暗料理/毒料理送人 ──────────────────────────────────────
// 挂 exchange.giftNpc 的 { giftOutcome }（COOK-6 通道），不另造赠礼路。
// 形状与 plainGiftOutcome 一致：返回 null 放行普通赠礼，返回 FeatureResult 即接管。
// 黑暗物判定：物件带 toxic 毒性、或 darkDish 标记、或剧毒怪料母版（苦腥/麻痹奇珍）。
export function isDarkGiftItem(item) {
  if (!item || typeof item !== "object") return false;
  if (item.darkDish) return true;
  if (Number(item.toxic) > 0) return true;
  const tags = item.tags || [];
  return item.treasureId === "venom_oddity" || (tags.includes("苦腥") && tags.includes("奇珍"));
}

// 怪人知音/投毒识破两路都在此返回 FeatureResult（确定性，rng 注入）。
// · 知音（weirdoDarkLover）：照单全收，好感 +15~25；
// · 常人被识破：createAngryState 立生气账（结仇走既有 anger 通道）——够格（capable）
//   的由调用方凭 npc.hostile/lethal 既有口径接生死战，账内记 poisonLethalEligible 供读；
// · 常人未识破：吃了中毒——毒效落现有状态槽口径写进角色账（淬毒/气乱/昏厥点/麻穴）。
export function darkGiftHook({ state, npc, item, itemName, nextInv, now = Date.now(), rng = Math.random } = {}) {
  if (!npc?.name || !isDarkGiftItem(item)) return null;
  const name = itemName || item.name;
  const taste = darkGiftOutcome(npc, { rng });
  if (taste.kind === "知音") {
    return {
      changes: {
        inv: nextInv,
        varTree: (prev) => {
          const known = markNpcAsKnown(prev || {}, npc.name);
          const cur = known.角色?.[npc.name]?.好感度 ?? 0;
          return {
            ...known,
            角色: { ...known.角色, [npc.name]: { ...(known.角色?.[npc.name] || {}), 好感度: cur + taste.affectionDelta } },
          };
        },
      },
      logs: [
        { t: "affection", text: `  ✦ ${npc.name}接过「${name}」两眼放光，连声称妙——竟是知音！（好感 +${taste.affectionDelta}）` },
      ],
      settle: `${npc.name}见了这${name}如获至宝，赞不绝口`,
    };
  }
  // 常人口径：投毒察觉检定（智谋=玩家悟性 vs 对方根骨+身法）
  const sp = state?.char?.special || {};
  const npcSp = npc?.special || {};
  const attempt = judgePoisonAttempt({
    actorWits: Number(sp.悟性) || 0,
    targetRoot: Number(npcSp.根骨 ?? npc.levelCap * 2) || 0,
    targetDodge: Number(npcSp.身法 ?? npc.levelCap) || 0,
    targetCapable: !!(npc.hostile || npc.lethal || (npc.levelCap ?? 0) >= 3),
    rng,
  });
  const toxicLoad = Number(item.toxic) || 40;
  if (attempt.detected) {
    return {
      changes: {
        inv: nextInv,
        varTree: (prev) => {
          const known = markNpcAsKnown(prev || {}, npc.name);
          const attrs = known.角色?.[npc.name] || {};
          const anger = attrs.生气状态?.active ? attrs.生气状态 : createAngryState("投毒被识破", now);
          return {
            ...known,
            角色: {
              ...known.角色,
              [npc.name]: {
                ...attrs,
                生气状态: { ...anger, attempts: [...(anger.attempts || []), { kind: "poison", detail: name, time: now }].slice(-10) },
                ...(attempt.lethalEligible ? { poisonLethalEligible: true } : {}),
              },
            },
          };
        },
      },
      logs: [
        { t: "err", text: `  ${npc.name}一眼就识破「${name}」里有鬼，勃然大怒——这事没法善了了！` },
      ],
      settle: `${npc.name}识破毒物，怒极翻脸`,
    };
  }
  // 未识破：吃了，毒效走现有状态槽（写进角色账，战斗结算读取口径同玩家四槽）
  const payload = darkDishPayload({ toxicLoad, nausea: 70, rng });
  return {
    changes: {
      inv: nextInv,
      varTree: (prev) => {
        const known = markNpcAsKnown(prev || {}, npc.name);
        const attrs = known.角色?.[npc.name] || {};
        const cur = typeof attrs.好感度 === "number" ? attrs.好感度 : 0;
        return {
          ...known,
          角色: {
            ...known.角色,
            [npc.name]: {
              ...attrs,
              好感度: cur + taste.affectionDelta, // 常人 -10
              ...(payload.hits.length ? { 所中毒害: payload.hits.map((h) => h.status) } : {}),
            },
          },
        };
      },
    },
    logs: [
      { t: "affection", text: `  ${npc.name}吃了「${name}」，脸色阵青阵白（好感 ${taste.affectionDelta}）` },
    ],
    settle: `${npc.name}不知就里吃下${name}，毒发难受`,
  };
}
