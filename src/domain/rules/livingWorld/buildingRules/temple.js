// WO-26D 寺院：香客盈门加成——祈福更灵、布施功德更厚、香烛价随局势。
const PILGRIM = "sit_pilgrim_flow";
const EFFECT_MULT = 1.5; // 香客盈门：祈福与布施效果倍率（工单「如 1.2」量级，取整后可见）

const has = (lens, id) => (lens?.situations || []).some((s) => s.id === id);

/**
 * 寺院活世界加成。
 * @returns { active, effectMult, incensePriceMult, note }
 */
export function templeBlessing(lens) {
  if (!has(lens, PILGRIM)) return { active: false, effectMult: 1, incensePriceMult: 1, note: null };
  const sit = (lens.situations || []).find((s) => s.id === PILGRIM);
  const incense = sit?.priceMod?.incense ?? 1.2;
  return { active: true, effectMult: EFFECT_MULT, incensePriceMult: incense, note: "香客盈门，祈福更灵" };
}

/** 祈福属性收益（基础 +1）按倍率取整——香客盈门时一次拜佛涨 2 点。 */
export function prayGain(effectMult) {
  return Math.max(1, Math.round(1 * (effectMult || 1)));
}

/** 布施声誉/功德收益按倍率取整。 */
export function almsGain(base, effectMult) {
  return Math.max(1, Math.round(base * (effectMult || 1)));
}
