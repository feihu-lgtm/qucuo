import { describe, expect, it } from "vitest";
import { MOVE_TYPE } from "./moveTypes.js";
import { absorbDamage, addHeartFire, eligibleForms, enterForm, formMove, heartFireGain, jingHong, npcBreakStep } from "./breakthrough.js";

describe("破境", () => {
  it("刚柔两路按主修定；内外功都过六十两路皆可", () => {
    expect(eligibleForms({ martialDims: { arts: { 刀法: 40, 剑法: 10 } } })).toEqual(["怒目"]);
    expect(eligibleForms({ martialDims: { arts: { 剑法: 40 } } })).toEqual(["低眉"]);
    expect(eligibleForms({ waigong: 70, neigong: 65 })).toEqual(["怒目", "低眉"]);
  });
  it("心火：挨打、守住、命中都涨，封顶一百", () => {
    expect(heartFireGain({ hpBefore: 100, hpAfter: 80, hpMax: 100, myMoveType: MOVE_TYPE.DEFENSE, counterSuccess: true })).toBe(28);
    expect(heartFireGain({ hpBefore: 100, hpAfter: 100, hpMax: 100, myMoveType: MOVE_TYPE.ATTACK, dealtDamage: 5 })).toBe(3);
    expect(addHeartFire(95, 20)).toBe(100);
  });
  it("入相：怒目起罡气，低眉立止水；招式冠相字", () => {
    expect(enterForm("怒目", { hpMax: 200 }).shield).toBe(40);
    expect(enterForm("低眉", { hpMax: 200 }).stillWater).toBe(3);
    expect(formMove({ name: "直拳" }, "怒目").name).toBe("怒·直拳");
  });
  it("惊鸿一式：攻招威力上抬、真气少耗两点", () => {
    const m = jingHong({ name: "直拳", type: MOVE_TYPE.ATTACK, baseDamageMultiplier: 1, energyCost: 3 });
    expect(m.baseDamageMultiplier).toBeCloseTo(1.5);
    expect(m.energyCost).toBe(1);
  });
  it("护体罡气先吃伤害；怒目守招回合多吃一成五", () => {
    expect(absorbDamage(30, { form: "怒目", shield: 20, myMoveType: MOVE_TYPE.ATTACK })).toEqual({ damage: 10, shield: 0, absorbed: 20 });
    expect(absorbDamage(20, { form: "怒目", shield: 0, myMoveType: MOVE_TYPE.DEFENSE }).damage).toBe(23);
  });
  it("对手先示兆一回合再破境", () => {
    expect(npcBreakStep({ heartFire: 100, hpRatio: 0.4 })).toBe("omen");
    expect(npcBreakStep({ heartFire: 100, hpRatio: 0.4, omen: true })).toBe("break");
    expect(npcBreakStep({ heartFire: 100, hpRatio: 0.6 })).toBe("none");
  });
});
