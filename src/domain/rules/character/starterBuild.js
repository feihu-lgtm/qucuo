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

export function drawStarterSkills(rng = random, excludedIds = []) {
  const excluded = new Set(excludedIds);
  const pool = STARTER_SKILLS.filter((skill) => !excluded.has(skill.id)).slice();
  for (let index = pool.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(rng() * (index + 1));
    [pool[index], pool[swap]] = [pool[swap], pool[index]];
  }
  return pool.slice(0, 3);
}

// ── v0.24.22 选武学：乡野杂学（三选随机抽）＋ 正统通用武学（十五门）两池并列 ──
// 主修必选一门（任意类型）；辅修可选一门，只能是内功或轻功，且与主修类型不同。
export const STARTER_SKILL_GROUP = Object.freeze({ FOLK: "乡野杂学" });

export function findStarterSkill(id) {
  if (!id) return null;
  return STARTER_SKILLS.find((skill) => skill.id === id) || CLASSIC_SKILL_BY_ID[id] || null;
}

export function isAuxSkill(skill) {
  return !!skill && (skill.type === SKILL_TYPE.NEIGONG || skill.type === SKILL_TYPE.QINGGONG);
}

// offeredIds：本页实际摆出来的武学 id（三张抽卡 + 正统十五门）。不在其中的 id 一律不认。
export function validateStarterPicks({ mainId, auxId } = {}, offeredIds = []) {
  const offered = new Set(offeredIds);
  const main = offered.has(mainId) ? findStarterSkill(mainId) : null;
  if (!main) return { ok: false, reason: "请先选一门主修武学" };
  if (!auxId) return { ok: true, mainId, auxId: null };
  const aux = offered.has(auxId) ? findStarterSkill(auxId) : null;
  if (!aux || aux.id === main.id) return { ok: false, reason: "辅修须另选一门" };
  if (!isAuxSkill(aux)) return { ok: false, reason: "辅修只能是内功或轻功" };
  if (aux.type === main.type) return { ok: false, reason: `主修已是${main.type}，辅修请换一类` };
  return { ok: true, mainId, auxId };
}

// 已选武学 → 存档 skills 记录。主修运功上阵；辅修内功/轻功是被动，同样记 active 以便统一展示。
export function starterSkillEntries({ mainId, auxId } = {}) {
  return [mainId, auxId]
    .map(findStarterSkill)
    .filter(Boolean)
    .map((skill) => ({
      ...skill, level: 1, exp: 0, maxExp: 100, stage: "入门",
      active: true, source: "开局", upgradable: true,
    }));
}

// 进入选武学步：只在首次进入时抽三张乡野杂学；从七维退回再进来沿用已抽的牌（重抽次数只在 rerollSkills 里扣）。
export function starterChoicesOnEnter(current, draw = drawStarterSkills) {
  return Array.isArray(current) && current.length ? current : draw();
}

// 新建手动角色的开局气血：当前值按含内功被动的有效上限补满，hp[1] 仍只记自身修为（被动一律派生，免得战斗/治疗重复叠加）。
export function starterHp(baseMaxHp, skills) {
  return [effectiveMaxHp(baseMaxHp, skills), baseMaxHp];
}
