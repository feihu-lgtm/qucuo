// NEGOT-1 全域交涉系统纯函数引擎（成长曲线校准 × 四策匹配 × 硬阈值主导 × 离散标签防注入）
import { createRng } from "../../../utils/rng.js";
import { checkSeed } from "./attributeCheck.js";
import { checkChance as culinaryCheckChance, readChecks as readCulinaryChecks } from "../kitchen/culinaryArts.js";

export const NEGOTIATION_DC = Object.freeze({
  easy: 40,
  normal: 58,
  hard: 82,
  extreme: 120,
});

export const NEGOTIATION_TACTICS = Object.freeze(["情理", "利诱", "威慑", "随从出面"]);

export const TACTIC_MOD = Object.freeze({
  match: 10,
  neutral: 0,
  mismatch: -10,
});

export const CRITICAL_BAND_WIDTH = 15;
export const BASE_SCORE = 30;
export const NON_AI_MAX = 105;
export const AI_MIN = -20;
export const AI_MAX = 20;

const TONE_SCORES = Object.freeze({
  sincere: 5,
  logical: 5,
  greedy: 0,
  hostile: -8,
  nonsense: -15,
});

const COMPANION_STANCE_SCORES = Object.freeze({
  help: 5,
  neutral: 0,
  oppose: -10,
});

const clamp = (min, max, v) => Math.max(min, Math.min(max, Number.isFinite(v) ? v : 0));

// 旧静态门槛（feastClimax=6, paomaMidnight=7/8）到新 DC 体系的零退化换算
export function legacyDcToNegotiationDc(oldDc) {
  return 30 + (Number(oldDc) - 5) * 3;
}

// 口才熟练度折算：唯一真源为 varTree.世界.灶艺.checks.口才，经 checkChance() 转为 30..140 后折算 0..18
export function computeOralBonus(varTree) {
  const oralEntry = readCulinaryChecks(varTree)?.口才;
  const oralChance = culinaryCheckChance(oralEntry);
  if (!Number.isFinite(oralChance)) return 0;
  return clamp(0, 18, Math.floor((oralChance - 30) / 6));
}

// 七维修正：智谋低于 5 不反扣魅力，确保旧魅力静态门槛零退化
export function computeStatBonus(char) {
  const special = char?.special || {};
  const charm = Number.isFinite(Number(special.魅力)) ? Number(special.魅力) : 5;
  const wits = Number.isFinite(Number(special.智谋)) ? Number(special.智谋) : 5;
  return clamp(-12, 20, (charm - 5) * 3 + Math.max(0, wits - 5));
}

// 反注入离散标签纯函数映射：只读白名单枚举，完全忽略任何数值 delta 注入
export function mapAiTagsToScore(tags, { hasCompanion = false } = {}) {
  if (!tags || typeof tags !== "object") {
    return { score: 0, attitude: "neutral", companionTrustDelta: 0, outOfCharacter: false };
  }
  if (tags.outOfCharacter === true) {
    return { score: AI_MIN, attitude: "angry", companionTrustDelta: 0, outOfCharacter: true };
  }
  const weaknessScore = tags.weaknessHit === true ? 10 : 0;
  const toneKey = Object.prototype.hasOwnProperty.call(TONE_SCORES, tags.tone) ? tags.tone : "nonsense";
  const toneScore = TONE_SCORES[toneKey];
  let companionScore = 0;
  let companionTrustDelta = 0;
  if (hasCompanion) {
    const stanceKey = Object.prototype.hasOwnProperty.call(COMPANION_STANCE_SCORES, tags.companionStance)
      ? tags.companionStance
      : "neutral";
    companionScore = COMPANION_STANCE_SCORES[stanceKey];
    if (stanceKey === "oppose") companionTrustDelta = -5;
  }
  return {
    score: clamp(AI_MIN, AI_MAX, weaknessScore + toneScore + companionScore),
    attitude: toneKey === "hostile" || toneKey === "nonsense" ? "wary" : "receptive",
    companionTrustDelta,
    outOfCharacter: false,
  };
}

// 解析 AI 末尾隐藏标签块 ⟦交涉标签:{...}⟧，并剥离隐藏块返回干净展示文本
export function parseNegotiationTagBlock(rawText = "") {
  const text = String(rawText || "");
  const match = text.match(/⟦交涉标签:(\{[\s\S]*?\})⟧/);
  if (!match) return { cleanText: text.trim(), tags: null };
  let parsed = null;
  try {
    const obj = JSON.parse(match[1]);
    parsed = {
      weaknessHit: obj.weaknessHit === true,
      tone: typeof obj.tone === "string" ? obj.tone : "nonsense",
      outOfCharacter: obj.outOfCharacter === true,
      companionStance: typeof obj.companionStance === "string" ? obj.companionStance : "neutral",
    };
  } catch {
    parsed = { weaknessHit: false, tone: "nonsense", outOfCharacter: false, companionStance: "neutral" };
  }
  return { cleanText: text.replace(match[0], "").trim(), tags: parsed };
}

// 全域交涉核心判定（三段式：必成 / 15 分临界定种骰 / 必败）
export function resolveNegotiation({
  char = {},
  varTree = null,
  dc = NEGOTIATION_DC.normal,
  level = "L0",
  tacticFit = "neutral",
  fameBonus = 0,
  leverageBonus = 0,
  companionBonus = 0,
  aiTags = null,
  hasCompanion = false,
  sceneId = "negotiation",
  day = 0,
  npcId = "npc",
  round = 1,
} = {}) {
  const statBonus = computeStatBonus(char);
  const oralBonus = computeOralBonus(varTree);
  const tacticMod = Object.prototype.hasOwnProperty.call(TACTIC_MOD, tacticFit) ? TACTIC_MOD[tacticFit] : 0;
  const clampedFame = clamp(-10, 10, Number(fameBonus) || 0);
  const clampedLeverage = clamp(0, 8, Number(leverageBonus) || 0);
  const clampedCompanion = clamp(-10, 9, Number(companionBonus) || 0);

  const nonAiScore = Math.min(
    NON_AI_MAX,
    BASE_SCORE + statBonus + oralBonus + tacticMod + clampedFame + clampedLeverage + clampedCompanion,
  );
  const aiResult = level === "L0" ? { score: 0, attitude: "neutral", companionTrustDelta: 0, outOfCharacter: false }
    : mapAiTagsToScore(aiTags, { hasCompanion });
  const score = nonAiScore + aiResult.score;
  const targetDc = Number(dc);

  if (score >= targetDc) {
    return {
      success: true,
      greatSuccess: score >= targetDc + CRITICAL_BAND_WIDTH,
      band: "guaranteed_success",
      chance: 1,
      roll: 0,
      score,
      nonAiScore,
      aiScore: aiResult.score,
      dc: targetDc,
      breakdown: { base: BASE_SCORE, statBonus, oralBonus, tacticMod, fameBonus: clampedFame, leverageBonus: clampedLeverage, companionBonus: clampedCompanion, aiScore: aiResult.score },
      aiMeta: aiResult,
    };
  }

  if (score <= targetDc - CRITICAL_BAND_WIDTH) {
    return {
      success: false,
      greatSuccess: false,
      band: "guaranteed_fail",
      chance: 0,
      roll: 1,
      score,
      nonAiScore,
      aiScore: aiResult.score,
      dc: targetDc,
      breakdown: { base: BASE_SCORE, statBonus, oralBonus, tacticMod, fameBonus: clampedFame, leverageBonus: clampedLeverage, companionBonus: clampedCompanion, aiScore: aiResult.score },
      aiMeta: aiResult,
    };
  }

  const chance = (score - (targetDc - CRITICAL_BAND_WIDTH)) / CRITICAL_BAND_WIDTH;
  const seed = checkSeed(`${sceneId}:${day}:${npcId}:${round}`);
  const roll = createRng(seed).random();
  return {
    success: roll < chance,
    greatSuccess: false,
    band: "contested",
    chance: Number(chance.toFixed(4)),
    roll: Number(roll.toFixed(4)),
    seed,
    score,
    nonAiScore,
    aiScore: aiResult.score,
    dc: targetDc,
    breakdown: { base: BASE_SCORE, statBonus, oralBonus, tacticMod, fameBonus: clampedFame, leverageBonus: clampedLeverage, companionBonus: clampedCompanion, aiScore: aiResult.score },
    aiMeta: aiResult,
  };
}
