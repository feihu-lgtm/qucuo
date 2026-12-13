import { random } from "../../../utils/rng.js";
import { STARTER_SKILLS } from "../../data/kungfu/starterKungfu.js";
import { CLASSIC_SKILL_BY_ID } from "../../data/kungfu/classicKungfu.js";
import { SKILL_TYPE } from "../../data/kungfu/skillType.js";
import { effectiveMaxHp } from "../../data/kungfu/qucuoKungfu.js";
import { SPECIAL_KEYS } from "../../data/character/specialKeys.js";

const SPECIAL_BASE = 0;
const SPECIAL_POINTS = 20;
const SPECIAL_TOTAL = SPECIAL_KEYS.length * SPECIAL_BASE + SPECIAL_POINTS;

export function baseSpecial() {
  return Object.fromEntries(SPECIAL_KEYS.map((key) => [key, SPECIAL_BASE]));
}

export function remainingSpecialPoints(special) {
  const spent = SPECIAL_KEYS.reduce((sum, key) => sum + ((special?.[key] ?? SPECIAL_BASE) - SPECIAL_BASE), 0);
  return SPECIAL_POINTS - spent;
}

export function adjustSpecial(special, key, delta) {
  if (!SPECIAL_KEYS.includes(key) || !Number.isFinite(delta)) return special;
  const current = special?.[key] ?? SPECIAL_BASE;
  const nextValue = Math.max(SPECIAL_BASE, Math.min(10, current + Math.trunc(delta)));
  const cost = nextValue - current;
  if (cost > remainingSpecialPoints(special)) return special;
  return { ...special, [key]: nextValue };
}

export function isCompleteSpecial(special) {
  return SPECIAL_KEYS.every((key) => Number.isInteger(special?.[key]) && special[key] >= SPECIAL_BASE && special[key] <= 10)
    && SPECIAL_KEYS.reduce((sum, key) => sum + special[key], 0) === SPECIAL_TOTAL;
}

export function randomizeSpecial(rng = random) {
  const special = baseSpecial();
  let points = SPECIAL_POINTS;
  while (points > 0) {
    const available = SPECIAL_KEYS.filter((key) => special[key] < 10);
    const key = available[Math.floor(rng() * available.length)];
    special[key] += 1;
    points -= 1;
  }
  return special;
}

// ── 选武学：乡野杂学（十门全列，不再随机抽）＋ 正统通用武学（十五门）两池并列 ──
// 主修必选一门（任意类型）；辅修可选一门（任意类型），只要不与主修同类——
// 招式按攻击/防御/状态分类（同类上阵互斥），内功、轻功各算一类。野球拳（攻击）可配讨饭手（防御）。
export const STARTER_SKILL_GROUP = Object.freeze({ FOLK: "乡野杂学" });

export function findStarterSkill(id) {
  if (!id) return null;
  return STARTER_SKILLS.find((skill) => skill.id === id) || CLASSIC_SKILL_BY_ID[id] || null;
}

// 武学的「类」：招式按出招类型（攻击/防御/状态）分，内功、轻功各一类；主辅修不得同类。
export function starterSkillKind(skill) {
  if (!skill) return "";
  return skill.type === SKILL_TYPE.MOVE ? `${skill.moveType || ""}招式` : skill.type;
}

// offeredIds：本页实际摆出来的武学 id（三张抽卡 + 正统十五门）。不在其中的 id 一律不认。
export function validateStarterPicks({ mainId, auxId } = {}, offeredIds = []) {
  const offered = new Set(offeredIds);
  const main = offered.has(mainId) ? findStarterSkill(mainId) : null;
  if (!main) return { ok: false, reason: "请先选一门主修武学" };
  if (!auxId) return { ok: true, mainId, auxId: null };
  const aux = offered.has(auxId) ? findStarterSkill(auxId) : null;
  if (!aux || aux.id === main.id) return { ok: false, reason: "辅修须另选一门" };
  if (starterSkillKind(aux) === starterSkillKind(main)) return { ok: false, reason: `主修已是${starterSkillKind(main)}，辅修请换一类` };
  return { ok: true, mainId, auxId };
}

// 已选武学 → 存档 skills 记录。主辅修都记 active：二者不同类，上阵不互斥（内功/轻功是被动）。
export function starterSkillEntries({ mainId, auxId } = {}) {
  return [mainId, auxId]
    .map(findStarterSkill)
    .filter(Boolean)
    .map((skill) => ({
      ...skill, level: 1, exp: 0, maxExp: 100, stage: "入门",
      active: true, source: "开局", upgradable: true,
    }));
}

// 新建手动角色的开局气血：当前值按含内功被动的有效上限补满，hp[1] 仍只记自身修为（被动一律派生，免得战斗/治疗重复叠加）。
export function starterHp(baseMaxHp, skills) {
  return [effectiveMaxHp(baseMaxHp, skills), baseMaxHp];
}
