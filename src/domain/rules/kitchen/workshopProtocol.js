// 起灶统一 W1-G：自由下料契合、酒窖18方加成整合、确定性定星与AI动态起名定星协议（纯函数，零IO、零UI）。
// 铁律：所有评分、星级上下界、18方加成与兜底命名全由本模块确定性算死；
// AI 只通过协议在 [minStars, maxStars] 内微调并起名/写评语，离线或畸形输出一律平滑回落。
import { CELLAR_RECIPES, hasDistiller } from "./cellarBrewing.js";
import { CATALOG_INDEX } from "../../data/items/catalog.js";
import { freshnessOf, pouchZoneOf } from "../economy/pouch.js";
import { craftOf, workshopOf } from "./workshopCatalog.js";

export const WORKSHOP_NAMING_PROTOCOL_VERSION = "qizao.workshop.naming.v1";

export const STAR_THRESHOLDS = Object.freeze([
  Object.freeze({ stars: 5, minScore: 92, quality: "红", label: "五星绝品" }),
  Object.freeze({ stars: 4, minScore: 80, quality: "紫", label: "四星上品" }),
  Object.freeze({ stars: 3, minScore: 65, quality: "蓝", label: "三星佳品" }),
  Object.freeze({ stars: 2, minScore: 45, quality: "绿", label: "二星良品" }),
  Object.freeze({ stars: 1, minScore: 0, quality: "白", label: "一星凡品" }),
]);

export const STAR_TO_QUALITY = Object.freeze(
  Object.fromEntries(STAR_THRESHOLDS.map((t) => [t.stars, t.quality])),
);

// 酒窖 18 方（含中原新曲共 20 方，唯一权威 CELLAR_RECIPES）命中加成常量
export const CELLAR_RECIPE_BONUS = Object.freeze({
  scoreBonus: 18,
  adjunctScorePerItem: 4,
  adjunctScoreCap: 8,
  beatCut: 1,
  starFloor: 3,
  distilledExtraScore: 4,
});

const QUALITY_SCORE = Object.freeze({ 白: 4, 绿: 8, 蓝: 12, 紫: 16, 橙: 20, 红: 24 });
const clamp = (n, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, Math.round(Number(n) || 0)));
const itemName = (it) => (typeof it === "object" ? it?.name : String(it || ""));
const itemQuality = (it) => (typeof it === "object" && it?.quality) || CATALOG_INDEX[itemName(it)]?.quality || "白";

// ── 自由下料契合度（确定性 0–100）────────────────────────────────────────
// 计算分区命中、关键词命中、品阶底分、奇珍（★）加成、多样性与新鲜度扣分。
export function evaluateMaterialFit(craftId, items = [], { day = 0, extraFreshDays = 0 } = {}) {
  const craft = typeof craftId === "object" ? craftId : craftOf(craftId);
  const list = Array.isArray(items) ? items.filter((it) => itemName(it)) : [];
  if (!craft || !list.length) {
    return { fitScore: 0, zoneHits: 0, keywordHits: 0, rareCount: 0, staleCount: 0, spoiledCount: 0, diversity: 0 };
  }
  const preferred = new Set(craft.preferredZones || []);
  const keywords = craft.keywords || [];
  let zoneHits = 0;
  let keywordHits = 0;
  let qualitySum = 0;
  let rareCount = 0;
  let staleCount = 0;
  let spoiledCount = 0;
  const uniqueNames = new Set();

  for (const it of list) {
    const name = itemName(it);
    uniqueNames.add(name);
    const zone = pouchZoneOf(it) || "其他";
    if (preferred.has(zone)) zoneHits += 1;
    if (keywords.some((kw) => name.includes(kw))) keywordHits += 1;
    qualitySum += QUALITY_SCORE[itemQuality(it)] ?? QUALITY_SCORE.白;
    if (name.includes("★") || (typeof it === "object" && it?.rare)) rareCount += 1;
    if (day > 0 && typeof it === "object") {
      const f = freshnessOf(it, day, extraFreshDays);
      if (f.state === "不新鲜") staleCount += 1;
      else if (f.state === "馊了") spoiledCount += 1;
    }
  }

  const count = list.length;
  const zoneScore = Math.round((zoneHits / count) * 26);
  const kwScore = Math.min(24, keywordHits * 9);
  const qualityScore = Math.min(20, Math.round(qualitySum / count));
  const diversity = uniqueNames.size;
  const diversityScore = Math.min(10, Math.max(0, diversity - 1) * 4);
  const rareScore = Math.min(12, rareCount * 6);
  const freshPenalty = staleCount * 10 + spoiledCount * 24;
  const fitScore = clamp(24 + zoneScore + kwScore + qualityScore + diversityScore + rareScore - freshPenalty, 0, 100);

  return { fitScore, zoneHits, keywordHits, rareCount, staleCount, spoiledCount, diversity };
}

// ── 酒窖 18 方加成整合（唯一出处 CELLAR_RECIPES）─────────────────────────
// 酒窖工坊自由下料时，若料槽包含任意一门 CELLAR_RECIPES 的「基底 + 曲」（蒸馏系须持蒸馏器），
// 自动触发古方加成；额外添加的自由辅料记为 adjuncts 并给额外风味加分。
const DISTILLED_CRAFT_ID = "cellar_distilled_baijiu";
const MEDICINAL_CRAFT_ID = "cellar_medicinal_wine";

export function matchCellarRecipeBonus(craftId, items = [], state = null) {
  const craft = typeof craftId === "object" ? craftId : craftOf(craftId);
  if (!craft || craft.workshopId !== "cellar") return null;
  const names = (Array.isArray(items) ? items : []).map(itemName).filter(Boolean);
  if (names.length < 2) return null;
  const nameSet = new Set(names);
  const canDistill = state ? hasDistiller(state) : false;

  const candidates = CELLAR_RECIPES.filter((r) => {
    if (!nameSet.has(r.base) || !nameSet.has(r.qu)) return false;
    if (r.distilled && !canDistill) return false;
    return true;
  });
  if (!candidates.length) return null;

  // 优先匹配与当前工艺大类对口的酒系（蒸馏烈酒优先蒸馏系、药材泡酒优先药酒系、本酿优先非蒸馏系）
  const wantDistilled = craft.id === DISTILLED_CRAFT_ID || craft.id === MEDICINAL_CRAFT_ID;
  const picked = candidates.find((r) => (craft.id === MEDICINAL_CRAFT_ID ? r.family === "药酒" : r.distilled === wantDistilled))
    || candidates.find((r) => !r.distilled)
    || candidates[0];

  // 计算自由加料（除命中配方的 1 份 base + 1 份 qu 之外的额外辅料）
  let usedBase = false;
  let usedQu = false;
  const adjuncts = [];
  for (const n of names) {
    if (!usedBase && n === picked.base) { usedBase = true; continue; }
    if (!usedQu && n === picked.qu) { usedQu = true; continue; }
    adjuncts.push(n);
  }
  const adjunctBonus = Math.min(CELLAR_RECIPE_BONUS.adjunctScoreCap, adjuncts.length * CELLAR_RECIPE_BONUS.adjunctScorePerItem);
  const scoreBonus = CELLAR_RECIPE_BONUS.scoreBonus
    + (picked.distilled ? CELLAR_RECIPE_BONUS.distilledExtraScore : 0)
    + adjunctBonus;

  return {
    recipeId: picked.id,
    family: picked.family,
    base: picked.base,
    qu: picked.qu,
    distilled: picked.distilled,
    canonicalResult: picked.result,
    adjuncts,
    exactClassic: adjuncts.length === 0,
    scoreBonus,
    beatCut: CELLAR_RECIPE_BONUS.beatCut,
    starFloor: CELLAR_RECIPE_BONUS.starFloor,
  };
}

// ── 确定性定分与定星 ─────────────────────────────────────────────────────
export function starRatingOfScore(score) {
  const s = clamp(score, 0, 100);
  for (const t of STAR_THRESHOLDS) {
    if (s >= t.minScore) return t.stars;
  }
  return 1;
}

export function computeWorkshopScore({
  craft,
  fitScore = 50,
  neigong = 0,
  rhythmHits = 0,
  agingBonus = 0,
  cellarMatch = null,
  brewQualityMod = 0,
} = {}) {
  const c = typeof craft === "string" ? craftOf(craft) : craft;
  const diffBonus = Math.min(10, Math.max(0, (c?.difficulty || 1) * 2));
  const ng = Math.max(0, Math.min(100, Number(neigong) || 0));
  const neigongBonus = ng >= 95 ? 12 : ng >= 80 ? 8 : ng >= 50 ? 4 : 0;
  const rhythmBonus = Math.min(15, Math.max(0, Math.floor(Number(rhythmHits) || 0) * 5));
  const ageBonus = Math.min(12, Math.max(0, Math.round(Number(agingBonus) || 0)));
  const cellarBonus = cellarMatch ? cellarMatch.scoreBonus : 0;
  const manualBonus = Math.min(10, Math.max(0, Math.round((Number(brewQualityMod) || 0) / 2)));

  // 原料契合占主体（55%），其余为手艺、节奏、内功、陈化与酒窖古方加成
  const baseFromFit = Math.round(clamp(fitScore, 0, 100) * 0.55);
  const total = clamp(baseFromFit + diffBonus + neigongBonus + rhythmBonus + ageBonus + cellarBonus + manualBonus, 0, 100);
  const rawStars = starRatingOfScore(total);
  const baseStars = cellarMatch ? Math.max(cellarMatch.starFloor, rawStars) : rawStars;
  const minStars = Math.max(cellarMatch ? cellarMatch.starFloor : 1, baseStars - 1);
  const maxStars = Math.min(5, baseStars + 1);

  return {
    score: total,
    baseStars,
    minStars,
    maxStars,
    quality: STAR_TO_QUALITY[baseStars] || "白",
    parts: { baseFromFit, diffBonus, neigongBonus, rhythmBonus, ageBonus, cellarBonus, manualBonus },
  };
}

// 确定性兜底成品名（非预制成句池，按事实拼装）：精确命中酒窖古方直用原名，否则取主料+工艺名。
export function fallbackProductName(slot, craft, cellarMatch = null) {
  const c = craft || craftOf(slot?.craftId);
  if (cellarMatch?.exactClassic && cellarMatch.canonicalResult) return cellarMatch.canonicalResult;
  if (cellarMatch?.canonicalResult && cellarMatch.adjuncts?.length) {
    const firstAdj = String(cellarMatch.adjuncts[0]).slice(0, 4);
    return `${firstAdj}${cellarMatch.canonicalResult}`.slice(0, 14);
  }
  const mats = Array.isArray(slot?.materials) ? slot.materials : [];
  const lead = mats[0] ? itemName(mats[0]).replace(/★/g, "").slice(0, 4) : "";
  const craftName = c?.name || "工坊手作";
  const combined = lead && !craftName.includes(lead) ? `${lead}${craftName}` : craftName;
  return combined.slice(0, 14);
}

// ── AI 动态起名定星协议（请求构造 + 响应校验回落）────────────────────────
export function buildAiNamingProtocolRequest(slot, { scoreCard, cellarMatch = null } = {}) {
  const craft = craftOf(slot?.craftId);
  const workshop = workshopOf(slot?.workshopId || craft?.workshopId);
  const card = scoreCard || computeWorkshopScore({
    craft,
    fitScore: slot?.fitScore ?? 50,
    neigong: slot?.neigong ?? 0,
    rhythmHits: slot?.rhythmHits ?? 0,
    agingBonus: slot?.agingBonus ?? 0,
    cellarMatch: cellarMatch ?? slot?.cellarMatch ?? null,
  });
  const matched = cellarMatch ?? slot?.cellarMatch ?? null;
  const fallbackName = fallbackProductName(slot, craft, matched);

  return {
    protocol: WORKSHOP_NAMING_PROTOCOL_VERSION,
    slotId: slot?.id || null,
    workshopId: workshop?.id || slot?.workshopId || null,
    workshopName: workshop?.name || "",
    craftId: craft?.id || slot?.craftId || null,
    craftName: craft?.name || "",
    materials: (slot?.materials || []).map((m) => ({
      name: itemName(m),
      quality: itemQuality(m),
      zone: pouchZoneOf(m) || "其他",
    })),
    cellarRecipeMatch: matched ? {
      recipeId: matched.recipeId,
      canonicalResult: matched.canonicalResult,
      adjuncts: matched.adjuncts || [],
      exactClassic: !!matched.exactClassic,
    } : null,
    rhythmSummary: {
      beatsDone: Number(slot?.beatsDone) || 0,
      targetBeats: Number(slot?.targetBeats) || (craft?.baseBeats ?? 1),
      rhythmHits: Number(slot?.rhythmHits) || 0,
      neigongBoosted: !!slot?.neigongBoosted,
    },
    deterministicAnchor: {
      score: card.score,
      baseStars: card.baseStars,
      minStars: card.minStars,
      maxStars: card.maxStars,
      quality: card.quality,
      fallbackName,
    },
    constraints: {
      nameMinLen: 2,
      nameMaxLen: 14,
      noteMaxLen: 60,
      maxFlavorTags: 3,
      noAgeWording: true,
      jsonOnly: true,
    },
  };
}

function extractJsonObject(raw) {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) return raw;
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = (fenced ? fenced[1] : trimmed).trim();
  try {
    const parsed = JSON.parse(body);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

const cleanText = (s, maxLen) => String(s || "").replace(/[\r\n\t]+/g, " ").replace(/[<>`]/g, "").trim().slice(0, maxLen);

export function parseAiNamingProtocolResponse(rawResponse, anchor) {
  const safeAnchor = {
    baseStars: Math.max(1, Math.min(5, Math.round(Number(anchor?.baseStars) || 1))),
    minStars: Math.max(1, Math.min(5, Math.round(Number(anchor?.minStars) || 1))),
    maxStars: Math.max(1, Math.min(5, Math.round(Number(anchor?.maxStars) || 5))),
    fallbackName: cleanText(anchor?.fallbackName || "工坊手作", 14) || "工坊手作",
  };
  if (safeAnchor.minStars > safeAnchor.maxStars) safeAnchor.minStars = safeAnchor.maxStars;

  const parsed = extractJsonObject(rawResponse);
  if (!parsed) {
    return {
      ok: false,
      source: "fallback",
      name: safeAnchor.fallbackName,
      stars: safeAnchor.baseStars,
      quality: STAR_TO_QUALITY[safeAnchor.baseStars] || "白",
      tastingNote: "",
      flavorTags: [],
      errors: ["invalid_json"],
    };
  }

  const errors = [];
  const rawName = cleanText(parsed.name, 14);
  const validName = rawName.length >= 2 ? rawName : null;
  if (!validName) errors.push("invalid_name");

  const rawStars = Number(parsed.stars);
  const hasValidStars = Number.isFinite(rawStars) && rawStars >= 1 && rawStars <= 5;
  if (!hasValidStars) errors.push("invalid_stars");
  const clampedStars = hasValidStars
    ? Math.max(safeAnchor.minStars, Math.min(safeAnchor.maxStars, Math.round(rawStars)))
    : safeAnchor.baseStars;

  const tastingNote = cleanText(parsed.tastingNote || parsed.note || "", 60);
  const rawTags = Array.isArray(parsed.flavorTags) ? parsed.flavorTags : [];
  const flavorTags = [...new Set(rawTags.map((t) => cleanText(t, 6)).filter(Boolean))].slice(0, 3);

  const usedAi = Boolean(validName || hasValidStars || tastingNote || flavorTags.length);
  return {
    ok: errors.length === 0,
    source: usedAi ? "ai" : "fallback",
    name: validName || safeAnchor.fallbackName,
    stars: clampedStars,
    quality: STAR_TO_QUALITY[clampedStars] || "白",
    tastingNote,
    flavorTags,
    errors,
  };
}
