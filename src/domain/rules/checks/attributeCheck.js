import { createRng } from "../../../utils/rng.js";

// 通用属性检定（纯函数、带种子）：同一 seed 同一属性值永远同一结果，
// 回放与测试可复现；不读全局 random、不写任何状态。
// 成功率 = 50% + (属性值 + bonus - 难度) × 8%，夹在 5%～95%。

export const CHECK_STEP = 0.08;
export const CHECK_FLOOR = 0.05;
export const CHECK_CEIL = 0.95;

export function checkSeed(text) {
  const str = String(text);
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function checkChance(value, dc = 5, bonus = 0) {
  const raw = 0.5 + (Number(value) + Number(bonus) - Number(dc)) * CHECK_STEP;
  if (!Number.isFinite(raw)) return CHECK_FLOOR;
  return Math.min(CHECK_CEIL, Math.max(CHECK_FLOOR, raw));
}

// attrs：七维属性表（char.special），缺失按 5 计。
export function attributeCheck(attrs, stat, { dc = 5, seed, bonus = 0 } = {}) {
  if (seed == null || seed === "") throw new Error("attributeCheck 须带 seed");
  const raw = Number(attrs?.[stat]);
  const value = Number.isFinite(raw) ? raw : 5;
  const chance = checkChance(value, dc, bonus);
  const roll = createRng(checkSeed(`${stat}|${seed}`)).random();
  return { stat, value, dc, chance, roll, success: roll < chance };
}
