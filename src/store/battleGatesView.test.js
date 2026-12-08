import { describe, expect, it } from "vitest";
import { battleGatesView, idleMove, takeItemPlan, withdrawPlan } from "./battleGatesView.js";
import { duelLineup } from "../domain/rules/companion/companion.js";
import { gameStore } from "./gameStore.js";

describe("四门视图", () => {
  it("切磋作拱手；恶战给抽身诸法与成算", () => {
    const base = { playerChar: { special: { 身法: 3 } }, playerHp: [50, 100], playerStatus: null, playerInv: [] };
    expect(battleGatesView({ ...base, npc: { name: "甲", special: { 身法: 6 } } }).withdraw.label).toBe("拱手");
    const v = battleGatesView({ ...base, npc: { name: "乙", hostile: true, special: { 身法: 6 } } });
    expect(v.withdraw.label).toBe("抽身");
    expect(v.withdraw.methods[0].id).toBe("run");
    expect(v.withdraw.baseOdds).toBeGreaterThan(0);
  });
  it("吃大宴：先于招式回足 46%，空招出手", () => {
    const plan = takeItemPlan({ name: "黄金家族诈马全席", tags: ["食品"], consumable: { hpRestore: 0.46 } });
    expect(plan.ok).toBe(true);
    expect(plan.pre.hpRestore).toBeCloseTo(0.46);
    expect(plan.bellyCost).toBe(1);
    expect(plan.pre.note).toContain("气血回了46%");
    expect(idleMove("服").baseDamageMultiplier).toBe(0);
  });
  it("拱手直接认输；抽身按成算掷，必成即成", () => {
    expect(withdrawPlan({ allowed: true, label: "拱手" }, "yield")).toEqual({ yield: true });
    const sure = withdrawPlan({ allowed: true, label: "抽身", methods: [{ id: "run", label: "抽身而退", odds: 1 }] }, "run");
    expect(sure.success).toBe(true);
    const fail = withdrawPlan({ allowed: true, label: "抽身", methods: [{ id: "mount", label: "策马", odds: 0 }] }, "mount");
    expect(fail.success).toBe(false);
    expect(fail.shielded).toBe(true);
  });
  it("回气被封时，锦囊正向回气落空且播报如实写明，回血不受影响", () => {
    const plan = takeItemPlan({ name: "醒神丹", category: "misc", consumable: { hpRestore: 0.2, energyRestore: 3 } }, { frozen: true });
    expect(plan.ok).toBe(true);
    expect(plan.pre.energyRestore).toBe(0);
    expect(plan.pre.hpRestore).toBeCloseTo(0.2);
    expect(plan.pre.note).toContain("回气被封");
    expect(plan.pre.note).not.toContain("真气回了3");
  });
  it("珍珠已认主未托管且不占出战位时，单挑路由可见「策马」；对手是珍珠或已托管时不给策马", () => {
    const prev = gameStore.getState().companionState;
    try {
      const cs = { ...prev, pearl: { unlocked: true, active: false, reserve: false, stationed: false, data: { name: "珍珠" } } };
      gameStore.setState({ companionState: cs });
      const foe = { name: "恶汉", hostile: true, special: { 身法: 6 } };
      expect(duelLineup(cs, foe).team).toBe(false);
      const base = { playerChar: { special: { 身法: 3 } }, playerHp: [50, 100], playerStatus: null, playerInv: [] };
      const solo = battleGatesView({ ...base, npc: foe });
      expect(solo.withdraw.methods.some((m) => m.id === "mount")).toBe(true);

      const vsPearl = battleGatesView({ ...base, npc: { name: "珍珠", hostile: true, special: { 身法: 6 } } });
      expect(vsPearl.withdraw.methods.some((m) => m.id === "mount")).toBe(false);

      gameStore.setState({ companionState: { ...cs, pearl: { ...cs.pearl, stationed: true } } });
      const stationed = battleGatesView({ ...base, npc: foe });
      expect(stationed.withdraw.methods.some((m) => m.id === "mount")).toBe(false);
    } finally {
      gameStore.setState({ companionState: prev });
    }
  });
});
