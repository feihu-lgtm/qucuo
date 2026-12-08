// COOK-12 厨艺功法（50 门，ART-01 ~ ART-50）：学习账本、查询与修正汇总（纯函数、确定性、无副作用）。
// 数据：src/content/teachableSkill/culinaryArts.js；账本：varTree.世界.灶艺.manuals（ART 编号数组，旧档缺省为空数组）。
// 「厨中十一艺」在 culinaryArts.js（同目录），与本模块的功法秘籍是两回事，互不读写。
//
// 已接线字段（只放这些，数据里出现别的键会被测试拦下）：
//   cookMod —— external / internal（五项评分的外功、内功项加点）、synergy（配合度）、
//              synergyFor{食材袋分区: 点}（锅里有该区食材才加）、synergyMultiSeasoning（调料 ≥3 份才加）、
//              techBonus{技法: 点} / flavorBonus{味型 id: 点}（总分加点）、floor（总分保底）、
//              freshDays（随身食材保鲜延长天数）、patinaStreakCut（包浆所需连胜减少）、
//              darkSuppress（邪道/毒料压制值加点）、brewDaysCut（酒窖出酒天数减少）、brewQuality（陈酿品质点，满 10 升一档）。
//   combatMod —— firstStrike（先手值，每 4 点合 1 点等效身法）、dodge（闪避率）、accuracy（压低对手闪避率）、
//              defense（防御系数）、damage（伤害倍率）、pierce（对手起守势时的破防伤害）、crit（暴击率，暴击 ×1.5）、
//              critDamage（暴击伤害加成）、hpMax（气血上限）、statusChance{状态: 率}（只抬既有招式的触发率）、
//              statusResist{状态: 率}（压低对手施加该状态的率）。状态只认 气乱 / 麻穴 / 淬毒 / 昏厥点。
// 汇总时逐项上限钳制（MOD_CAPS），学满 50 门也不会让任何一项爆表；本模块不碰厨武潜能（日上限 15）与分号流水（日上限 120）。
import { CULINARY_MANUALS as BASE_CULINARY_MANUALS } from "../../../content/teachableSkill/culinaryArts.js";
import { ZHONGYUAN_CULINARY_MANUALS } from "../../../content/teachableSkill/culinaryArtsZhongyuan.js";

const CULINARY_MANUALS = Object.freeze([...BASE_CULINARY_MANUALS, ...ZHONGYUAN_CULINARY_MANUALS]);
const CULINARY_MANUAL_BY_ID = Object.freeze(Object.fromEntries(CULINARY_MANUALS.map((m) => [m.id, m])));
const CULINARY_MANUAL_BY_NAME = Object.freeze(Object.fromEntries(CULINARY_MANUALS.map((m) => [m.name, m])));
export { CULINARY_MANUALS as ALL_CULINARY_MANUALS, CULINARY_MANUAL_BY_ID as ALL_CULINARY_MANUAL_BY_ID, CULINARY_MANUAL_BY_NAME as ALL_CULINARY_MANUAL_BY_NAME };

export const MANUALS_PATH = "manuals";
export const LEGAL_MANUAL_STATUSES = Object.freeze(["气乱", "麻穴", "淬毒", "昏厥点"]);

export const COOK_MOD_KEYS = Object.freeze(["external", "internal", "synergy", "synergyFor", "synergyMultiSeasoning", "techBonus", "flavorBonus", "floor", "freshDays", "patinaStreakCut", "darkSuppress", "brewDaysCut", "brewQuality"]);
export const COMBAT_MOD_KEYS = Object.freeze(["firstStrike", "dodge", "accuracy", "defense", "damage", "pierce", "crit", "critDamage", "hpMax", "statusChance", "statusResist"]);

// 汇总上限（逐项；对象型字段按每个键单独钳）
export const MOD_CAPS = Object.freeze({
  external: 25, internal: 20, synergy: 25, synergyFor: 12, synergyMultiSeasoning: 10, techBonus: 25, flavorBonus: 20,
  floor: 80, freshDays: 2, patinaStreakCut: 3, darkSuppress: 40, brewDaysCut: 3, brewQuality: 20,
  firstStrike: 16, dodge: 0.2, accuracy: 0.2, defense: 0.3, damage: 0.3, pierce: 0.25, crit: 0.3, critDamage: 0.3, hpMax: 0.15,
  statusChance: 0.2, statusResist: 0.3,
});

const MAP_KEYS = new Set(["synergyFor", "techBonus", "flavorBonus", "statusChance", "statusResist"]);
const MAX_KEYS = new Set(["floor"]); // 保底取最高，不相加

// 按编号或功法名都能查（任务奖励、传功对白里常直接写名字）
export const manualOf = (idOrName) => CULINARY_MANUAL_BY_ID[idOrName] || CULINARY_MANUAL_BY_NAME[idOrName] || null;

// 账本读取：旧档没有 manuals 键、或被写坏成非数组，一律当空；去重、滤掉不认识的编号
export function readManuals(source) {
  const raw = Array.isArray(source) ? source : source?.世界?.灶艺?.[MANUALS_PATH] ?? source?.[MANUALS_PATH];
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.filter((id) => typeof id === "string" && CULINARY_MANUAL_BY_ID[id]))];
}

export const getLearnedCulinaryArts = (source) => readManuals(source).map((id) => CULINARY_MANUAL_BY_ID[id]);
export const hasLearnedCulinaryArt = (source, id) => readManuals(source).includes(id);

// 学习（纯）：返回 { varTree, learned, reason }；已学或不认识的编号不改账
export function learnCulinaryArt(varTree, idOrName) {
  const entry = manualOf(idOrName);
  if (!entry) return { varTree, learned: false, reason: `没有「${idOrName}」这门功法` };
  const id = entry.id;
  if (hasLearnedCulinaryArt(varTree, id)) return { varTree, learned: false, reason: `「${entry.name}」已经学会了` };
  const current = readManuals(varTree);
  const world = varTree?.世界 || {};
  const ledger = world.灶艺 || {};
  return {
    varTree: { ...(varTree || {}), 世界: { ...world, 灶艺: { ...ledger, [MANUALS_PATH]: [...current, id] } } },
    learned: true,
    reason: null,
  };
}

function aggregate(ids, field) {
  const out = {};
  for (const id of readManuals(ids)) {
    const mod = CULINARY_MANUAL_BY_ID[id]?.[field] || {};
    for (const [key, value] of Object.entries(mod)) {
      if (MAP_KEYS.has(key)) {
        const bucket = (out[key] ||= {});
        for (const [k, v] of Object.entries(value || {})) bucket[k] = (bucket[k] || 0) + (Number(v) || 0);
      } else if (MAX_KEYS.has(key)) {
        out[key] = Math.max(out[key] || 0, Number(value) || 0);
      } else {
        out[key] = (out[key] || 0) + (Number(value) || 0);
      }
    }
  }
  for (const [key, value] of Object.entries(out)) {
    const cap = MOD_CAPS[key];
    if (cap == null) continue;
    if (MAP_KEYS.has(key)) for (const k of Object.keys(value)) value[k] = round(Math.min(cap, value[k]));
    else out[key] = round(Math.min(cap, value));
  }
  return out;
}
const round = (v) => Math.round(v * 1000) / 1000;

export const aggregateCulinaryArtCookMods = (source) => aggregate(readManuals(source), "cookMod");
export const aggregateCulinaryArtCombatMods = (source) => aggregate(readManuals(source), "combatMod");

// 战斗装配用：把已学功法的战斗修正挂到角色副本上（manualMods），战斗结算的各接缝读它
export function charWithManualCombat(char, varTree) {
  const mods = aggregateCulinaryArtCombatMods(varTree);
  return Object.keys(mods).length ? { ...(char || {}), manualMods: mods } : char;
}

// 汇总卡（给 View / UI）：已学、按类统计、修正一览
export function culinaryManualSummary(varTree) {
  const learned = getLearnedCulinaryArts(varTree);
  const byGroup = {};
  for (const m of CULINARY_MANUALS) {
    const g = (byGroup[m.group] ||= { total: 0, learned: 0 });
    g.total += 1;
    if (learned.includes(m)) g.learned += 1;
  }
  return { total: CULINARY_MANUALS.length, learned: learned.length, byGroup, cookMods: aggregateCulinaryArtCookMods(varTree), combatMods: aggregateCulinaryArtCombatMods(varTree) };
}
