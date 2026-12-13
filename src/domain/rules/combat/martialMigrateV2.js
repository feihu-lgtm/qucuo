// A3 十七功迁移（设计稿 3.4）：新角色、低修为新角色卡、无 version:2 老档（含脏档）与 v2 幂等清洗，一个入口。
// 只在 martialV2 开启后由三处入口调用：engine/newGame.js、app/hooks/useAutosave.js、app/hooks/useCardImportHandlers.js。
// 纯函数：不改入参，返回 { martialDims } 供调用方落到 char 上，再经 syncDerivedCharStats 派生后天四维与兼容摘要。
import { DIM_KEYS, ART_KEYS, foldLegacyArts } from "./martialDims.js";
import { SCORE_THRESHOLDS, START_DIM_TABLE, MARTIAL_VERSION, clamp10, isV2Dims, syncDerivedCharStats } from "./martialScale.js";
import { advanceSkillStages, applyPotSink, defaultSkillLock } from "./martialPractice.js";
import { artsOfSkill, OUTER_ARTS } from "../../data/kungfu/martialMapping.js";
import { seedCulinaryArts } from "../kitchen/culinaryArts.js";

const OLD_SAVE_CAP = 90; // 老档非内功门槛封顶 8 档（90），9/10 宗师档只能练上去
const LOW_CARD_MAX = 20; // 角色卡修为不高于此值，按新角色起跑线开局
const START_ART_CAP = 16;
const START_SKILL_BONUS = 10;

const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const clampInt = (v) => Math.max(0, Math.min(100, Math.round(n(v))));

// 十一路外功各自的主基本功（外功初值 = min(16, round(主基本功 × 0.5))）
const ART_MAIN = Object.freeze({
  拳掌: "硬功", 长柄: "硬功",
  腿法: "轻功", 剑法: "轻功", 刀法: "轻功", 暗器: "轻功",
  毒术: "内功", 医术: "内功", 琴功: "耳功", 指爪: "悟", 短柄: "悟",
});
const mainOf = (dims, art) => (ART_MAIN[art] === "悟" ? (n(dims.眼功) + n(dims.耳功) + n(dims.软功)) / 3 : n(dims[ART_MAIN[art]]));

function startArts(dims) {
  return Object.fromEntries(ART_KEYS.map((k) => [k, Math.min(START_ART_CAP, Math.round(mainOf(dims, k) * 0.5))]));
}

function outerArtsOf(skill) {
  return artsOfSkill(skill).arts.filter((k) => OUTER_ARTS.includes(k));
}

// 新角色起跑线：七维投入 0–10 查表得基本功 5–20；外功初值后，每门初始武学对口外功共 +10（两路各 +5）
export function startMartialDims(special = {}, skills = []) {
  const pick = (k) => START_DIM_TABLE[clamp10(special?.[k])];
  const wu = pick("悟性");
  const dims = { 内功: pick("根骨"), 眼功: wu, 耳功: wu, 硬功: pick("体魄"), 软功: wu, 轻功: pick("身法") };
  const arts = startArts(dims);
  for (const skill of Array.isArray(skills) ? skills : []) {
    const keys = outerArtsOf(skill);
    for (const k of keys) arts[k] = clampInt(arts[k] + START_SKILL_BONUS / keys.length);
  }
  return { version: MARTIAL_VERSION, dims, arts, carry: {} };
}

// 灶艺账（厨中十一艺）→ 十一路 / 基本功对口；只回并超出七维播种值的真实修炼量
const KITCHEN_TO_GONG = Object.freeze({
  刀法: ["刀法"], 剑法: ["剑法"], 拳掌: ["拳掌"], 枪法: ["长柄"], 棍法: ["长柄"], 斧法: ["长柄"],
  腿法: ["腿法"], 指爪: ["指爪"], 投掷: ["暗器"], 轻功: ["轻功"], 内功: ["内功"],
});
function mergeKitchenArts(md, varTree, special) {
  const raw = varTree?.世界?.灶艺?.arts;
  if (!isObj(raw)) return;
  const seed = seedCulinaryArts(special);
  for (const [kitchenKey, targets] of Object.entries(KITCHEN_TO_GONG)) {
    if (!(kitchenKey in raw)) continue;
    const gain = Math.max(0, clampInt(raw[kitchenKey]) - n(seed[kitchenKey]));
    if (!gain) continue;
    for (const key of targets) {
      const bucket = DIM_KEYS.includes(key) ? md.dims : md.arts;
      bucket[key] = clampInt(bucket[key] + gain);
    }
  }
}

function migrateLegacy(char, { varTree, skills }) {
  const special = isObj(char.special) ? char.special : {};
  const v1 = isObj(char.martialDims) ? char.martialDims : {};
  const v1Dims = isObj(v1.dims) ? v1.dims : {};
  const lift = (k) => Math.min(OLD_SAVE_CAP, SCORE_THRESHOLDS[clamp10(special[k])]);
  const wu = lift("悟性");
  const dims = {
    内功: clampInt(Math.max(n(char.neigong), n(v1Dims.内功))),
    眼功: wu, 耳功: wu, 硬功: lift("体魄"), 软功: wu, 轻功: lift("身法"),
  };
  const arts = startArts(dims);
  // 只有已学武学的对口路数继承旧外功单值；没有外功武学的老档由拳掌继承
  const waigong = clampInt(char.waigong);
  const learned = new Set((Array.isArray(skills) ? skills : []).flatMap(outerArtsOf));
  if (!learned.size) learned.add("拳掌");
  for (const k of learned) arts[k] = Math.max(arts[k], waigong);
  // v1 的 arts 是 waigong 的逐路平移值，不是真实修炼，弃用；v1 的 base 废弃
  const md = { version: MARTIAL_VERSION, dims, arts, carry: {} };
  mergeKitchenArts(md, varTree, special);
  return md;
}

// v2 幂等清洗：旧十一路键折入十一路（取大），丢未知键、钳回 0–100、carry 钳 [0, 1)
function cleanV2(md) {
  const dimsIn = isObj(md.dims) ? md.dims : {};
  const artsIn = isObj(md.arts) ? foldLegacyArts(md.arts) : {};
  const carryIn = isObj(md.carry) ? foldLegacyArts(md.carry) : {};
  const dims = Object.fromEntries(DIM_KEYS.map((k) => [k, clampInt(dimsIn[k])]));
  const arts = Object.fromEntries(ART_KEYS.map((k) => [k, clampInt(artsIn[k])]));
  const carry = {};
  for (const k of [...DIM_KEYS, ...ART_KEYS]) {
    const c = n(carryIn[k]);
    if (c > 0) carry[k] = Math.min(0.75, Math.floor(c * 4) / 4);
  }
  return { version: MARTIAL_VERSION, dims, arts, carry };
}

// 入口：isNew 新开局；fromCard 角色卡创角；其余为读档。skills 必须由调用方显式传入（读档取顶层 snap.skills）。
export function migrateMartialDimsV2(char = {}, { varTree, skills, fromCard = false, isNew = false } = {}) {
  const c = isObj(char) ? char : {};
  const existing = c.martialDims;
  if (!isNew && isObj(existing) && existing.version === MARTIAL_VERSION) return cleanV2(existing);
  const lowCard = fromCard && Math.max(n(c.neigong), n(c.waigong)) <= LOW_CARD_MAX;
  if (isNew || lowCard) return startMartialDims(c.special, skills);
  return migrateLegacy(c, { varTree, skills });
}

// 三处入口共用的落档助手：迁移 → 派生同步（迁移不改气血）→ 武学境界按熟练度补晋 →
// 非 v2 老档首次迁移时把没花完的旧潜能一次性折算。返回 { char, skills, pot }，pot 恒为 0。
export function ensureMartialV2(char, { varTree, skills, pot = 0, fromCard = false, isNew = false, time = 0, flags } = {}) {
  const wasV2 = isV2Dims(char?.martialDims) && !isNew;
  const md = migrateMartialDimsV2(char, { varTree, skills, fromCard, isNew });
  let nextChar = syncDerivedCharStats({ ...(char || {}), martialDims: md });
  let nextSkills = advanceSkillStages(skills, md, { locked: defaultSkillLock({ flags }) }).skills;
  if (!wasV2 && Number(pot) > 0) {
    const sunk = applyPotSink({ char: nextChar, skills: nextSkills, varTree, time, flags }, Number(pot));
    if (sunk) { nextChar = sunk.char; nextSkills = sunk.skills; }
  }
  return { char: nextChar, skills: nextSkills, pot: 0 };
}
