// FEAST-5b 修罗场/分家争产/生死簿联动行为级回归
import { describe, it, expect, beforeAll } from "vitest";
import { recognitionRoll, estateOf, inheritancePlan, isViolentDeath } from "../../plugins/dungeon/rules/funeralFeud.js";

beforeAll(async () => { await import("../../domain/rules/content/loadDefaultContent.js"); });
const feudState = (over = {}) => ({
  room: { name: "鱼定村" }, char: { money: 100, hp: [80, 100], moveset: [{ name: "掌" }], special: { 身法: 3, 眼功: 5 } },
  time: 48, inv: [], companionState: {},
  varTree: {
    世界: {
      盛事: { f1: {
        status: "running", clock: { stageIndex: 1, hour: 48, stageStartHour: 48 }, doneRites: [], meters: { 礼数: 60, 哀荣: 50 }, meterLog: [],
        cast: { district: "鱼定村", kind: "funeral", deceased: "死者甲", mourner: "家属乙", guests: ["吊客丙", "吊客丁"], burial: "土葬", violent: true, killer: "玩家" },
      } },
      生死: { 死者甲: { status: "dead", violent: true, killer: "玩家", turn: 10 } },
    }, 角色: {},
  },
  ...over,
});

describe("生死簿联动口径", () => {
  it("violent=true 横死、无 violent 寿终平静", () => {
    expect(isViolentDeath({ violent: true })).toBe(true);
    expect(isViolentDeath({ status: "dead" })).toBe(false);
  });
  it("lethal win 落账带 killer/violent（recordLethalOutcome）", async () => {
    const { recordLethalOutcome, lethalVerdict } = await import("../../domain/rules/combat/lethal.js");
    const verdict = lethalVerdict({ outcome: "win", lethal: true });
    const book = recordLethalOutcome({}, { name: "张三" }, verdict, { turn: 1, place: "鱼定村", killer: "玩家" });
    expect(book.张三.violent).toBe(true);
    expect(book.张三.killer).toBe("玩家");
    // spared 不记横死
    const spared = recordLethalOutcome({}, { name: "李四" }, lethalVerdict({ outcome: "win", lethal: true, spare: true }), { turn: 1 });
    expect(spared.李四.violent).toBeUndefined();
  });
});

describe("凶手吊唁修罗场", () => {
  it("识破判定确定性：同状态同结果，身法高可蒙混", () => {
    const st = feudState();
    const r1 = recognitionRoll(st, { eventId: "f1", deceased: "死者甲" });
    const r2 = recognitionRoll(st, { eventId: "f1", deceased: "死者甲" });
    expect(r1.recognized).toBe(r2.recognized);
    expect(r1.roll).toBe(r2.roll);
    const sneaky = feudState({ char: { ...st.char, special: { 身法: 20, 眼功: 5 } } });
    const r3 = recognitionRoll(sneaky, { eventId: "f1", deceased: "死者甲" });
    expect(r3.recognized).toBe(false); // 身法 20+5 > 眼功 4+骰至多10
  });
  it("吊唁：凶手被识破落 feudSparked，生死战 probe 放通；非凶手无修罗场", async () => {
    const { probeFuneralMourn, settleFuneralMourn, probeFuneralFeudFight } = await import("./funeralFeud.js");
    const st = feudState();
    expect(probeFuneralMourn(st, { id: "f1" }).pass).toBe(true);
    // 让识破必中：身法 0
    const weak = feudState({ char: { ...st.char, special: { 身法: 0 } } });
    const r = settleFuneralMourn(weak, { id: "f1" });
    expect(r.changes.time).toBe(49);
    if (r.feud?.recognized) {
      const tree = r.changes.varTree(weak.varTree);
      expect(tree.世界.盛事.f1.cast.feudSparked).toBe(true);
      const st2 = { ...weak, varTree: tree };
      expect(probeFuneralFeudFight(st2, { id: "f1" }).pass).toBe(true);
    }
    // 非凶手：无 feud
    const innocent = feudState();
    innocent.varTree.世界.盛事.f1.cast.killer = "";
    const r2 = settleFuneralMourn(innocent, { id: "f1" });
    expect(r2.feud).toBeNull();
    // 重复吊唁拒
    const st3 = feudState();
    st3.varTree.世界.盛事.f1.cast.mourned = true;
    expect(probeFuneralMourn(st3, { id: "f1" }).pass).toBe(false);
  });
  it("生死战胜利落 feudResolved 幂等拒再战", async () => {
    const { settleFuneralFeudFight, probeFuneralFeudFight } = await import("./funeralFeud.js");
    const st = feudState();
    st.varTree.世界.盛事.f1.cast.feudSparked = true;
    const r = settleFuneralFeudFight(st, { id: "f1" });
    expect(r.changes.time).toBe(50);
    if (typeof r.changes.varTree === "function") {
      const tree = r.changes.varTree(st.varTree);
      expect(tree.世界.盛事.f1.cast.feudResolved).toBeTruthy();
      // 主审裁定(a)真致死：主丧落生死簿 killer=玩家 violent 横死，账实一致
      expect(tree.世界.生死?.家属乙?.killer).toBe("玩家");
      expect(tree.世界.生死?.家属乙?.violent).toBe(true);
      const st2 = { ...st, varTree: tree };
      expect(probeFuneralFeudFight(st2, { id: "f1" }).pass).toBe(false);
    }
  });
});

describe("审计补链：白事血战走 BATTLE-2 事实链", () => {
  it("血债血偿按生死相搏写：逐回合去数交锋、不抱拳不讲交情、不报气血点数", async () => {
    const { settleFuneralFeudFight } = await import("./funeralFeud.js");
    const { hasHpNumber } = await import("../../domain/rules/combat/vitalityScale.js");
    const st = feudState();
    st.varTree.世界.盛事.f1.cast.feudSparked = true;
    const { facts } = settleFuneralFeudFight(st, { id: "f1" });
    expect(facts).toContain("战斗性质：生死相搏");
    expect(facts).toContain("不写抱拳致意");
    expect(facts).toMatch(/第1回合 /);
    const battleLines = facts.split("\n").filter((l) => /^第\d+回合 /.test(l));
    expect(battleLines.length).toBeGreaterThan(0);
    for (const line of battleLines) expect(hasHpNumber(line)).toBe(false);
  });
});

describe("分家争产守恒", () => {
  it("遗产只来自死者真实持有、全归主丧、件数守恒、幂等只分一次；无遗产如实报", async () => {
    const { settleInheritance, probeInheritance } = await import("./funeralFeud.js");
    // 死者甲不在名册 → estateOf 空 → 如实无遗产
    const st = feudState();
    const r = settleInheritance(st, { id: "f1" });
    expect(r.facts).toContain("没有遗物可分");
    expect(r.changes.time).toBe(49);
    const tree = r.changes.varTree(st.varTree);
    expect(tree.世界.盛事.f1.cast.estateSettled).toBeTruthy();
    const st2 = { ...st, varTree: tree };
    expect(probeInheritance(st2, { id: "f1" }).pass).toBe(false);
    // 两端不可定位 → 零转移且事实不写归属（死者甲/家属乙均不在场实例）
    expect(r.facts).not.toContain("归主丧家属乙（");
    // inheritancePlan 守恒：n 件进 n 件出
    const plan = inheritancePlan([{ name: "刀" }, { name: "锅" }], { mourner: "家属乙" });
    expect(plan.length).toBe(2);
    expect(plan.every((p) => p.to === "家属乙")).toBe(true);
  });
  it("名册死者遗产取其定义 carry（不凭空造）", () => {
    return import("../../domain/data/npc/residentNpcs.js").then(({ RESIDENT_NPCS }) => {
      const district = Object.keys(RESIDENT_NPCS)[0];
      const withCarry = RESIDENT_NPCS[district].find((n) => n.carry?.length);
      if (withCarry) {
        const st = { room: {}, companionState: {}, roomCache: {}, varTree: { 世界: {} } };
        const estate = estateOf(st, withCarry.name);
        expect(estate.length).toBe(withCarry.carry.length);
      }
    });
  });
});
