// 六维基本功 × 十二路外功的键名与只读接口（设计稿 docs/设计稿_六维十二路大一统重构.md）。
// v1 的迁移、底子快照 base 与「超出底子」加成已随 PR D4 删除：十八功读绝对值，尺子与派生见 martialScale.js，
// 迁移见 martialMigrateV2.js，战斗口径见 martialCombat.js。这里只留键名、读取与厨艺功法（manualMods）战斗接缝。
// 全部纯函数，零 AI，不读写 UI。

export const DIM_KEYS = Object.freeze(["内功", "眼功", "耳功", "硬功", "软功", "轻功"]);
export const ART_KEYS = Object.freeze([
  "拳法", "掌法", "指爪", "腿法", "剑法", "刀法",
  "枪法", "棍法", "斧法", "奇门", "暗器投掷", "毒术药理",
]);

const clampGong = (v) => Math.max(0, Math.min(100, Math.round(Number(v) || 0)));

// 读取接口：未带十八功的对象读 0
export function dimOf(char, key) {
  const v = char?.martialDims?.dims?.[key];
  return DIM_KEYS.includes(key) ? clampGong(v ?? 0) : 0;
}
export function artOf(char, key) {
  const v = char?.martialDims?.arts?.[key];
  return ART_KEYS.includes(key) ? clampGong(v ?? 0) : 0;
}

// ── 厨艺功法（COOK-12）战斗接缝：修正挂在单位的 manualMods 上（culinaryManuals.charWithManualCombat），
//    没学功法时全为 0，结算逐字不变。十八功单位的轻功/耳功/硬功另走 martialCombat.js 的绝对值口径。
const manual = (char, key) => Number(char?.manualMods?.[key]) || 0;
export const firstStrikeBonus = (char) => manual(char, "firstStrike") / 4;
export const dodgeBonus = (char) => manual(char, "dodge");
export const defenseCoefBonus = (char) => manual(char, "defense");
// COOK-12 功法：压低对手闪避率（识破虚招、投掷命中）
export const accuracyBonus = (char) => manual(char, "accuracy");
// COOK-12 功法：伤害系数——伤害倍率、对手起守势时的破防、暴击（只在学过暴击功法时才掷骰，random 序列不受影响）
// skipCrit：十八功单位（PR B）的暴击统一在回合开始由眼功·看破掷，这里不再掷
export function manualDamageCoef(attacker, defender, roll, skipCrit = false) {
  let coef = 1 + manual(attacker, "damage");
  if (defender?.move?.type === "防御") coef *= 1 + manual(attacker, "pierce");
  const crit = skipCrit ? 0 : manual(attacker, "crit");
  if (crit > 0 && roll() < crit) coef *= 1.5 + manual(attacker, "critDamage");
  return coef;
}
// COOK-12 功法：既有合法状态的触发率加成与抗性（只调既有招式已带的状态，不新增状态）
export const statusChanceBonus = (char, status) => Number(char?.manualMods?.statusChance?.[status]) || 0;
export const statusResistBonus = (char, status) => Number(char?.manualMods?.statusResist?.[status]) || 0;
