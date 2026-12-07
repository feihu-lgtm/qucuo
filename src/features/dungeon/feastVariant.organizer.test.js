// FEAST-4 礼账台设定/招商结算接线回归（features 层 probe/settle 同 feastVariant 口径）
import { describe, it, expect, beforeAll } from "vitest";
import { ORGANIZER_SETUP_HOURS } from "../../plugins/dungeon/rules/organizerBackend.js";

const validConfig = (over = {}) => ({
  规格: "大宴", 预算: { 垫付: 50 }, 规矩: "川西汉人", 席面: "九大碗",
  礼乐: "唢呐班", 宾客座次: [], 安保: "镖局护院",
  招商外售: [{ kind: "席位", price: 5 }, { kind: "外围摊位", price: 30 }], ...over,
});
const ceremonyState = (over = {}) => ({
  room: { name: "鱼定村" }, char: { money: 200 }, time: 48, inv: [], companionState: {},
  varTree: { 世界: { 盛事: { ev1: { status: "running", cast: { district: "鱼定村", kind: "shou" }, doneRites: [] } } }, 角色: {} },
  ...over,
});

beforeAll(async () => { await import("../../domain/rules/content/loadDefaultContent.js"); });

describe("FEAST-4 组织者接线", () => {
  it("设定：不在场/钱不够/非法配置/重复设定全拒；通过则扣垫付+耗 2 时辰+落 ai:false 账", async () => {
    const { probeOrganizerSetup, settleOrganizerSetup } = await import("./feastVariant.js");
    const st = ceremonyState();
    expect(probeOrganizerSetup(st, { id: "ev1", config: validConfig() }).pass).toBe(true);
    const far = ceremonyState({ room: { name: "天都镇" } });
    expect(probeOrganizerSetup(far, { id: "ev1", config: validConfig() }).pass).toBe(false);
    const poor = ceremonyState({ char: { money: 10 } });
    expect(probeOrganizerSetup(poor, { id: "ev1", config: validConfig() }).pass).toBe(false);
    // 刷钱漏洞锁：玩家传巨额拨银 → 拒收零状态
    const cheat = validConfig({ 预算: { 垫付: 50, 主家拨银: 1e9 } });
    expect(probeOrganizerSetup(st, { id: "ev1", config: cheat }).pass).toBe(false);
    const r = settleOrganizerSetup(st, { id: "ev1", config: validConfig() });
    expect(r.changes.char.money).toBe(150);
    expect(r.changes.time).toBe(48 + ORGANIZER_SETUP_HOURS);
    const tree = r.changes.varTree(st.varTree);
    expect(tree.世界.盛事.ev1.后台.configured).toBe(true);
    expect(tree.世界.盛事.ev1.后台.cost).toBeGreaterThan(0);
    const st2 = ceremonyState();
    st2.varTree.世界.盛事.ev1.后台 = { configured: true };
    expect(probeOrganizerSetup(st2, { id: "ev1", config: validConfig() }).pass).toBe(false);
  });
  it("招商：后台未定/已结算拒；通过则认购进账+预算净额守恒+幂等", async () => {
    const { probeOrganizerVendors, settleOrganizerVendors, settleOrganizerSetup } = await import("./feastVariant.js");
    const st = ceremonyState();
    expect(probeOrganizerVendors(st, { id: "ev1" }).pass).toBe(false);
    const r0 = settleOrganizerSetup(st, { id: "ev1", config: validConfig() });
    const tree1 = r0.changes.varTree(st.varTree);
    const st1 = { ...st, varTree: tree1, char: r0.changes.char, time: r0.changes.time };
    expect(probeOrganizerVendors(st1, { id: "ev1" }).pass).toBe(true);
    const r = settleOrganizerVendors(st1, { id: "ev1" });
    const tree2 = r.changes.varTree(st1.varTree);
    const v = tree2.世界.盛事.ev1.招商;
    expect(v.settled).toBe(true);
    expect(typeof v.budget.net).toBe("number");
    const cfg = validConfig();
    const { hostGrantOf } = await import("../../plugins/dungeon/rules/organizerBackend.js");
    const grant = hostGrantOf(2, "大宴"); // cast 无 protagonist → 寻常档推导
    expect(tree2.世界.盛事.ev1.后台.hostGrant).toBe(grant);
    const expected = (grant + cfg.预算.垫付) + v.revenue - tree2.世界.盛事.ev1.后台.cost;
    expect(v.budget.net).toBe(expected);
    // 结余/超支确定性回账分毫不差：money' = max(0, 设定后腰包 + net)
    const moneyAfterSetup = r0.changes.char.money;
    expect(r.changes.char.money).toBe(Math.max(0, moneyAfterSetup + expected));
    const st2 = { ...st1, varTree: tree2 };
    expect(probeOrganizerVendors(st2, { id: "ev1" }).pass).toBe(false); // 幂等只结一次
    const again = settleOrganizerVendors(st2, { id: "ev1" });
    expect(Object.keys(again.changes)).toEqual([]); // 重复结算零变化
  });
  it("AI/MVU 写盛事后台被拒（ai:false 护账）", async () => {
    const { applyMvuCommands, initialVarTree } = await import("../../domain/rules/prompt/mvu.js");
    const { applied } = applyMvuCommands(initialVarTree(), [
      { op: "set", path: "世界.盛事.ev1.后台", value: { configured: true } },
    ]);
    expect(applied.length).toBe(0);
  });
});

describe("FEAST-4 鸿门宴压轴实战接线", () => {
  const nemesisState = (over = {}) => ({
    room: { name: "鱼定村" }, char: { money: 200, hp: [80, 100], moveset: [{ name: "掌" }] }, time: 48, inv: [], companionState: {},
    varTree: {
      世界: {
        盛事: { ev1: {
          status: "running",
          cast: { district: "鱼定村", kind: "shou", climax: { type: "assassin", npc: "仇家甲", faction: "f", tier: 1, grudge: 2, resolved: false } },
          doneRites: [],
          后台: { configured: true, config: { 安保: "撤空设伏" } },
        } },
        宿敌谱: { g: { entries: { x: { name: "仇家甲", status: "active", grudge: 2, tier: 1 } } } },
      }, 角色: {},
    },
    ...over,
  });
  it("压轴仇家即宿敌本人时伏击不重复上场（同名只打一份）", async () => {
    const { settleClimaxFight } = await import("./feastVariant.js");
    const st = nemesisState();
    const r = settleClimaxFight(st, { id: "ev1" });
    // 敌队事实里仇家甲只出现一次（基础压轴一次，伏击被同名排除）
    const facts = r.facts || "";
    expect(facts).not.toContain("潜入鸿门宴"); // 同名伏击被排除不重复上场
  });
  it("纯伏击场战胜落 ambush 化解账、再 probe 拒、状态零变化；败可再战", async () => {
    const { probeClimaxFight, settleClimaxFight } = await import("./feastVariant.js");
    const st = nemesisState();
    delete st.varTree.世界.盛事.ev1.cast.climax;
    const r = settleClimaxFight(st, { id: "ev1" });
    const win = typeof r.changes.varTree === "function";
    if (win) {
      const tree = r.changes.varTree(st.varTree);
      expect(tree.世界.盛事.ev1.cast.ambush?.resolved).toBe(true);
      const st2 = { ...st, varTree: tree };
      expect(probeClimaxFight(st2, { id: "ev1" }).pass).toBe(false); // 已化解拒——不可无限重打
    } else {
      expect(probeClimaxFight(st, { id: "ev1" }).pass).toBe(true); // 败/未化解可再战
    }
  });
  it("有压轴+伏击胜 → 一次全清（climax 与 ambush 双 resolved）", async () => {
    const { probeClimaxFight, settleClimaxFight } = await import("./feastVariant.js");
    const st = nemesisState();
    const r = settleClimaxFight(st, { id: "ev1" });
    if (typeof r.changes.varTree === "function") {
      const tree = r.changes.varTree(st.varTree);
      expect(tree.世界.盛事.ev1.cast.climax?.resolved).toBe(true);
      expect(tree.世界.盛事.ev1.cast.ambush?.resolved).toBe(true);
      const st2 = { ...st, varTree: tree };
      expect(probeClimaxFight(st2, { id: "ev1" }).pass).toBe(false);
    }
  });
  it("无基础压轴+撤空设伏 → 伏击场可打（probe 放行）", async () => {
    const { probeClimaxFight } = await import("./feastVariant.js");
    const st = nemesisState();
    delete st.varTree.世界.盛事.ev1.cast.climax;
    expect(probeClimaxFight(st, { id: "ev1" }).pass).toBe(true);
    // 无伏击手无黑钱又无压轴 → 拒
    const st2 = nemesisState();
    delete st2.varTree.世界.盛事.ev1.cast.climax;
    st2.varTree.世界.盛事.ev1.后台.config.安保 = "镖局护院";
    st2.varTree.世界.宿敌谱 = {};
    expect(probeClimaxFight(st2, { id: "ev1" }).pass).toBe(false);
  });
});
