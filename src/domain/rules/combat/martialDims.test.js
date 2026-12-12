// 十八功键名与只读接口（PR D4 重录基线）：v1 迁移、底子快照与「超出底子」加成已删，十八功读绝对值；
// 厨艺功法（manualMods）接缝保留；开局与读档一律落 v2 十八功。
import { describe, it, expect } from "vitest";
import {
  DIM_KEYS, ART_KEYS, dimOf, artOf, firstStrikeBonus, dodgeBonus, defenseCoefBonus, accuracyBonus,
  manualDamageCoef, statusChanceBonus, statusResistBonus,
} from "./martialDims.js";
import { resolveTurn } from "./resolveTurn.js";
import { setSeed } from "../../../utils/rng.js";
import { buildInitialGameState } from "../../../engine/newGame.js";

describe("十八功键位与读取", () => {
  it("六维十二路键位完整且冻结", () => {
    expect(DIM_KEYS).toEqual(["内功", "眼功", "耳功", "硬功", "软功", "轻功"]);
    expect(ART_KEYS).toHaveLength(12);
    expect(Object.isFrozen(ART_KEYS)).toBe(true);
  });
  it("读绝对值并钳 0–100，非法键与无十八功对象为 0", () => {
    const char = { martialDims: { version: 2, dims: { 内功: 150, 眼功: -3 }, arts: { 剑法: 42.4 } } };
    expect([dimOf(char, "内功"), dimOf(char, "眼功"), artOf(char, "剑法"), artOf(char, "屠龙"), dimOf({}, "内功")]).toEqual([100, 0, 42, 0, 0]);
  });
});

describe("厨艺功法接缝", () => {
  it("没学功法时全为 0、伤害系数为 1 且不掷骰", () => {
    let rolled = 0;
    const roll = () => { rolled += 1; return 0; };
    expect([firstStrikeBonus({}), dodgeBonus({}), defenseCoefBonus({}), accuracyBonus({})]).toEqual([0, 0, 0, 0]);
    expect(manualDamageCoef({}, {}, roll)).toBe(1);
    expect(rolled).toBe(0);
    expect(statusChanceBonus({}, "麻穴") + statusResistBonus({}, "麻穴")).toBe(0);
  });
  it("学了功法按 manualMods 生效；十八功单位跳过功法暴击（改由看破掷）", () => {
    const mods = { manualMods: { firstStrike: 2, dodge: 0.05, defense: 0.1, crit: 1, critDamage: 0.2, damage: 0.1 } };
    expect([firstStrikeBonus(mods), dodgeBonus(mods), defenseCoefBonus(mods)]).toEqual([0.5, 0.05, 0.1]);
    expect(manualDamageCoef(mods, {}, () => 0)).toBeCloseTo(1.1 * 1.7, 6);
    expect(manualDamageCoef(mods, {}, () => 0, true)).toBeCloseTo(1.1, 6);
  });
  it("裸单位结算同种子逐字可复现", () => {
    const side = () => ({ move: { name: "直拳", type: "攻击", baseDamageMultiplier: 1 }, hp: [100, 100], energy: [10, 10], special: { 体魄: 5, 身法: 5 }, baseAtk: 30 });
    setSeed(7);
    const a = resolveTurn(side(), side());
    setSeed(7);
    expect(resolveTurn(side(), side())).toEqual(a);
  });
});

describe("开局与读档落 v2 十八功", () => {
  it("新开局与读档恢复后 char.martialDims 都是 version 2，pot 归零", () => {
    const fresh = buildInitialGameState(null, 42);
    expect(fresh.char.martialDims.version).toBe(2);
    expect(fresh.pot).toBe(0);
    const legacy = { ...fresh.char, neigong: 33, waigong: 44 };
    delete legacy.martialDims;
    const restored = buildInitialGameState({ preset: fresh.preset, snap: { ...fresh, char: legacy, pot: 20 } }, 42);
    expect(restored.char.martialDims.version).toBe(2);
    expect(restored.char.martialDims.dims.内功).toBeGreaterThanOrEqual(33);
    expect(restored.pot).toBe(0);
  });
});
