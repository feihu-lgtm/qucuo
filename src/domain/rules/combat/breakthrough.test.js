import { resolveTurn } from "./resolveTurn.js";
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

describe("破境 Devin Review 回归", () => {
  it("惊鸿一式：0 费回气招仍为 0 费，4 费攻招降至 2 费且不重复叠加", () => {
    const rec = jingHong({ id: "rec", name: "吐纳调息", type: MOVE_TYPE.STATUS, energyCost: 0 });
    expect(rec.energyCost).toBe(0);
    const atk = jingHong({ id: "a1", name: "重斩", type: MOVE_TYPE.ATTACK, energyCost: 4, baseDamageMultiplier: 1.2 });
    expect(atk.energyCost).toBe(2);
    expect(atk.jingHong).toBe(true);
  });

  it("护体罡气救下慢手时，不误判击倒取消其攻招（含攻攻对撞与先手反击）", () => {
    const sideA = {
      move: { id: "a1", name: "直拳", type: MOVE_TYPE.ATTACK, energyCost: 1, baseDamageMultiplier: 1 },
      special: { 体魄: 5, 根骨: 5, 身法: 3 }, waigong: 10, neigong: 10, baseAtk: 25, equipAtk: 0, equipDef: 0,
      hp: [15, 100], energy: [5, 10], statusSlots: null, shield: 40,
    };
    const sideB = {
      move: { id: "b1", name: "快剑", type: MOVE_TYPE.ATTACK, energyCost: 1, baseDamageMultiplier: 1 },
      special: { 体魄: 5, 根骨: 5, 身法: 9 }, waigong: 10, neigong: 10, baseAtk: 25, equipAtk: 0, equipDef: 0,
      hp: [100, 100], energy: [5, 10], statusSlots: null, shield: 0,
    };
    const clash = resolveTurn(sideA, sideB);
    expect(clash.moveCancelledA).toBeFalsy();
    expect(clash.damageToB).toBeGreaterThan(0);

    const sideBPreempt = {
      ...sideB,
      move: { id: "b2", name: "先手反震", type: MOVE_TYPE.DEFENSE, energyCost: 1, baseDamageMultiplier: 0.5, onCounterSuccessDamageRatio: 1, onCounterSuccessPreemptive: true },
    };
    const counter = resolveTurn(sideA, sideBPreempt);
    expect(counter.damageToB).toBeGreaterThan(0);
  });

  it("带「破」字的攻招命中可引爆「沉疴」，但不引爆其他印记", () => {
    const atkBreak = { id: "jw", name: "金乌破妄剑", type: MOVE_TYPE.ATTACK, energyCost: 2, baseDamageMultiplier: 1 };
    const statusMove = { id: "st", name: "运功", type: MOVE_TYPE.STATUS, energyCost: 0, baseDamageMultiplier: 0 };
    const mkSideA = (move) => ({ move, special: { 体魄: 5, 根骨: 5, 身法: 5 }, waigong: 10, neigong: 10, baseAtk: 30, equipAtk: 0, equipDef: 0, hp: [100, 100], energy: [5, 10], statusSlots: null });
    const mkSideB = (mark) => ({ move: statusMove, special: { 体魄: 5, 根骨: 5, 身法: 5 }, waigong: 10, neigong: 10, baseAtk: 20, equipAtk: 0, equipDef: 0, hp: [100, 100], energy: [5, 10], statusSlots: { mark } });

    const hitChenKe = resolveTurn(mkSideA(atkBreak), mkSideB({ name: "沉疴", stacks: 2 }));
    expect(hitChenKe.markDetonatedOnB).toBe(2);

    const hitOther = resolveTurn(mkSideA(atkBreak), mkSideB({ name: "内伤", stacks: 2 }));
    expect(hitOther.markDetonatedOnB).toBe(0);
  });
});

describe("先手致死判定计入沉疴引爆（Devin Review）", () => {
  const atk = (name, mult = 1) => ({ id: name, name, type: MOVE_TYPE.ATTACK, baseDamageMultiplier: mult, energyCost: 0 });
  const side = (move, { hp = 100, speed = 5, mark = null, baseAtk = 30 } = {}) => ({
    move, special: { 体魄: 5, 根骨: 5, 身法: speed }, waigong: 10, neigong: 10, baseAtk, equipAtk: 0, equipDef: 0,
    hp: [hp, 100], energy: [5, 10], statusSlots: mark ? { control: null, drain: null, mark } : null,
  });
  it("快的一方基础伤害不致死、加上引爆致死：慢的一方不得还手", () => {
    // 先摸出基础伤害，再把对方血量设在「基础伤害之上、基础+引爆之下」
    const probe = resolveTurn(side(atk("破空拳"), { speed: 9 }), side(atk("直拳"), { speed: 1 }));
    const base = probe.damageToB;
    const r = resolveTurn(side(atk("破空拳"), { speed: 9 }), side(atk("直拳"), { speed: 1, hp: base + 5, mark: { name: "沉疴", stacks: 2 } }));
    expect(r.damageToB).toBeGreaterThanOrEqual(base + 5);
    expect(r.moveCancelledB).toBe(true);
    expect(r.damageToA).toBe(0);
  });
  it("反过来对方先手同理", () => {
    const probe = resolveTurn(side(atk("直拳"), { speed: 1 }), side(atk("破空拳"), { speed: 9 }));
    const base = probe.damageToA;
    const r = resolveTurn(side(atk("直拳"), { speed: 1, hp: base + 5, mark: { name: "沉疴", stacks: 2 } }), side(atk("破空拳"), { speed: 9 }));
    expect(r.moveCancelledA).toBe(true);
    expect(r.damageToB).toBe(0);
  });
});

describe("先手致死判定与最终结算同口径（Devin Review 第二轮）", () => {
  const atk = (name, extra = {}) => ({ id: name, name, type: MOVE_TYPE.ATTACK, baseDamageMultiplier: 1, energyCost: 0, ...extra });
  const side = (move, { hp = 100, speed = 5, mark = null } = {}) => ({
    move, special: { 体魄: 5, 根骨: 5, 身法: speed }, waigong: 10, neigong: 10, baseAtk: 30, equipAtk: 0, equipDef: 0,
    hp: [hp, 100], energy: [5, 10], statusSlots: mark ? { control: null, drain: null, mark } : null,
  });
  const base = () => resolveTurn(side(atk("破空拳"), { speed: 9 }), side(atk("直拳"), { speed: 1 })).damageToB;
  it("后手闪开了先手那一击：不算致死，后手照常出招，沉疴不引爆", () => {
    const hp = base() + 5;
    const r = resolveTurn(side(atk("破空拳"), { speed: 9 }), side(atk("直拳", { dodgeChance: 1 }), { speed: 1, hp, mark: { name: "沉疴", stacks: 2 } }));
    expect(r.dodgeSuccessB).toBe(true);
    expect(r.moveCancelledB).toBeFalsy();
    expect(r.damageToB).toBe(0);
    expect(r.damageToA).toBeGreaterThan(0);
  });
  it("后手本招回血够撑过合计伤害：不取消后手", () => {
    const b = base();
    const r0 = resolveTurn(side(atk("破空拳"), { speed: 9 }), side(atk("直拳"), { speed: 1, hp: b + 5, mark: { name: "沉疴", stacks: 2 } }));
    const total = r0.damageToB;
    // 气血比合计伤害少 3，但本招回一成气血（10 点）：活得下来
    const r = resolveTurn(side(atk("破空拳"), { speed: 9 }), side(atk("直拳", { hpRestore: 0.1 }), { speed: 1, hp: total - 3, mark: { name: "沉疴", stacks: 2 } }));
    expect(r.moveCancelledB).toBeFalsy();
    expect(r.damageToA).toBeGreaterThan(0);
  });
});
