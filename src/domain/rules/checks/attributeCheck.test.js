import { describe, expect, it } from "vitest";
import { attributeCheck, checkChance, CHECK_CEIL, CHECK_FLOOR } from "./attributeCheck.js";

describe("attributeCheck 通用属性检定", () => {
  it("同 seed 同属性值结果完全一致", () => {
    const a = attributeCheck({ 智谋: 7 }, "智谋", { dc: 6, seed: "stone_x|苏宛" });
    const b = attributeCheck({ 智谋: 7 }, "智谋", { dc: 6, seed: "stone_x|苏宛" });
    expect(a).toEqual(b);
  });

  it("不同 seed 骰值不同", () => {
    const rolls = new Set(Array.from({ length: 20 }, (_, i) => attributeCheck({ 智谋: 5 }, "智谋", { seed: i }).roll));
    expect(rolls.size).toBeGreaterThan(15);
  });

  it("属性越高成功率越高、夹在上下限", () => {
    expect(checkChance(5, 5)).toBeCloseTo(0.5);
    expect(checkChance(8, 5)).toBeGreaterThan(checkChance(6, 5));
    expect(checkChance(99, 5)).toBe(CHECK_CEIL);
    expect(checkChance(-99, 5)).toBe(CHECK_FLOOR);
  });

  it("success 由 roll < chance 判定；缺属性按 5", () => {
    const r = attributeCheck({}, "智谋", { dc: 5, seed: "s" });
    expect(r.value).toBe(5);
    expect(r.success).toBe(r.roll < r.chance);
  });

  it("高属性在同一批种子上成功次数不少于低属性", () => {
    const wins = (v) => Array.from({ length: 200 }, (_, i) => attributeCheck({ 智谋: v }, "智谋", { dc: 6, seed: i }).success).filter(Boolean).length;
    expect(wins(9)).toBeGreaterThan(wins(3));
  });

  it("不带 seed 直接拒绝——杜绝隐式全局随机", () => {
    expect(() => attributeCheck({ 智谋: 5 }, "智谋", {})).toThrow();
  });

  it("纯函数：不改入参", () => {
    const attrs = Object.freeze({ 智谋: 6 });
    expect(() => attributeCheck(attrs, "智谋", { seed: 1 })).not.toThrow();
  });
});
