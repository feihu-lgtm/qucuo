// FEAST-4 组织者后台行为级回归：档位真实/校验/造价确定/预算守恒/礼账台闸门/招商种子可复现
import { describe, it, expect, beforeAll } from "vitest";
import {
  SPEC_TIERS, SECURITY_TIERS, VENDOR_OFFERS, validateOrganizerConfig, organizerCostOf,
  settleBudget, ORGANIZER_SETUP_HOURS,
} from "./organizerBackend.js";
import { rollBuyers, npcWealthTier, eligibleBuyers, WEALTH_CAPACITY } from "./rollBuyers.js";
import { hostGrantOf, HOST_GRANT } from "./organizerBackend.js";

const validConfig = (over = {}) => ({
  规格: "大宴", 预算: { 垫付: 50 }, 规矩: "川西汉人", 席面: "九大碗",
  礼乐: "唢呐班", 宾客座次: [], 安保: "镖局护院",
  招商外售: [{ kind: "席位", price: 5 }, { kind: "外围摊位", price: 30 }], ...over,
});

describe("配置校验与造价", () => {
  it("合法配置零错误；非法档位/负预算/低价招商逐项报出", () => {
    expect(validateOrganizerConfig(validConfig())).toEqual([]);
    expect(validateOrganizerConfig(validConfig({ 规格: "满汉全席" }))).toContain("规格非法");
    // 刷钱漏洞锁：主家拨银非玩家输入——传任何值（含 1e9）都拒收
    expect(validateOrganizerConfig(validConfig({ 预算: { 垫付: 0, 主家拨银: 1e9 } }))).toContain("主家拨银非玩家输入——由主家财力档×规格确定性推导");
    expect(validateOrganizerConfig(validConfig({ 预算: { 垫付: 0, 主家拨银: 100 } }))).toContain("主家拨银非玩家输入——由主家财力档×规格确定性推导");
    expect(validateOrganizerConfig(validConfig({ 招商外售: [{ kind: "席位", price: 1 }] }))).toContain("席位报价低于底价");
    expect(validateOrganizerConfig(null)).toEqual(["后台配置缺失"]);
  });
  it("造价确定性：同配置同价，规格越大越贵，撤空设伏零安保成本但带 hongmen 旗", () => {
    const c1 = organizerCostOf(validConfig());
    expect(c1).toBe(organizerCostOf(validConfig()));
    expect(organizerCostOf(validConfig({ 规格: "千人盛典" }))).toBeGreaterThan(c1);
    expect(SECURITY_TIERS.撤空设伏.hongmen).toBe(true);
    expect(SECURITY_TIERS.撤空设伏.cost).toBe(0);
    expect(Object.keys(SPEC_TIERS).length).toBe(4);
    expect(Object.keys(VENDOR_OFFERS).length).toBe(5);
  });
});

describe("主家拨银确定性推导", () => {
  it("财力档×规格查表、同输入可复现、取不到按寻常档", () => {
    expect(hostGrantOf(3, "大宴")).toBe(HOST_GRANT[3]["大宴"]);
    expect(hostGrantOf(3, "大宴")).toBe(hostGrantOf(3, "大宴"));
    expect(hostGrantOf(1, "家宴")).toBeLessThan(hostGrantOf(3, "家宴"));
    expect(hostGrantOf(99, "大宴")).toBe(HOST_GRANT[2]["大宴"]);
    expect(hostGrantOf(2, "千人盛典")).toBeGreaterThan(hostGrantOf(2, "家宴"));
  });
});

describe("预算守恒", () => {
  it("超支记 overrun、结余归组织者、零和不多不少", () => {
    expect(settleBudget({ allocated: 100, spent: 150, revenue: 0 })).toEqual({ net: -50, overrun: 50, surplus: 0, organizerDelta: -50 });
    expect(settleBudget({ allocated: 100, spent: 80, revenue: 60 })).toEqual({ net: 80, overrun: 0, surplus: 80, organizerDelta: 80 });
    expect(settleBudget({ allocated: 0, spent: 0, revenue: 0 }).net).toBe(0);
  });
});

describe("rollBuyers 确定性与资格闸", () => {
  const residents = [
    { name: "土司头人", title: "土司", faction: "鱼定土司府" },
    { name: "店小二", title: "伙计" },
    { name: "常住猎户", brief: "寻常人家" },
  ];
  const mkState = (over = {}) => ({ varTree: { 世界: {}, 角色: {} }, companionState: {}, ...over });
  const offers = [{ kind: "席位", price: 5 }, { kind: "冠名", price: 100 }];
  it("同 eventId+day 结果逐字节一致；不同 day 序列独立", () => {
    const st = mkState();
    const r1 = rollBuyers({ eventId: "e1", day: 3, district: "鱼定村", offers, config: validConfig(), residents, state: st });
    const r2 = rollBuyers({ eventId: "e1", day: 3, district: "鱼定村", offers, config: validConfig(), residents, state: st });
    expect(JSON.stringify(r1.buyers)).toBe(JSON.stringify(r2.buyers));
    expect(r1.revenue).toBe(r2.revenue);
  });
  it("财力不足不认购：穷苦伙计买不起 100 两冠名", () => {
    expect(npcWealthTier({ title: "伙计" })).toBe(1);
    expect(npcWealthTier({ title: "土司" })).toBe(3);
    expect(WEALTH_CAPACITY[1]).toBeLessThan(100);
    const st = mkState();
    for (let day = 0; day < 10; day += 1) {
      const r = rollBuyers({ eventId: "e1", day, district: "鱼定村", offers: [{ kind: "冠名", price: 100 }], config: validConfig(), residents, state: st });
      expect(r.buyers.some((b) => b.npc === "店小二")).toBe(false);
    }
  });
  it("死者/入队同伴/兽类不认购（与盛事宾客同口径 ceremonyNpcAvailable）", () => {
    const st = mkState({
      varTree: { 世界: { 生死: { 常住猎户: { status: "dead" } } }, 角色: {} },
      companionState: { imported_土司头人: { unlocked: true, data: { name: "土司头人" } } },
    });
    const pool = eligibleBuyers([...residents, { name: "雪豹", beast: true }], st);
    expect(pool.some((n) => n.name === "常住猎户")).toBe(false);
    expect(pool.some((n) => n.name === "土司头人")).toBe(false);
    expect(pool.some((n) => n.name === "雪豹")).toBe(false);
    // 未死未入队的常驻猎户以外仍在池（同口径不冤杀）
    const st2 = mkState();
    expect(eligibleBuyers(residents, st2).some((n) => n.name === "常住猎户")).toBe(true);
  });

  it("鸿门宴/黑钱敌队溯源确定性：宿敌谱 active 才出伏击，黑钱权重折暗流徒众，取不到不出", async () => {
    const { hongmenAmbushOf, darkStreamFoesOf } = await import("./feastClimax.js");
    const empty = { 世界: {} };
    expect(hongmenAmbushOf(empty, { eventId: "e1" })).toBeNull();
    expect(darkStreamFoesOf(empty, { district: "乌有乡", eventId: "e1", riskWeights: { heist: 0.3 } })).toEqual([]); // 无暗流在册据点取不到不出
    const withNemesis = { 世界: { 宿敌谱: { g: { entries: { x: { name: "仇家甲", status: "active", grudge: 2, tier: 2 } } } } } };
    const a1 = hongmenAmbushOf(withNemesis, { eventId: "e1" });
    expect(a1.name).toBe("仇家甲");
    expect(a1.hostile).toBe(true);
    expect(JSON.stringify(a1)).toBe(JSON.stringify(hongmenAmbushOf(withNemesis, { eventId: "e1" }))); // 同种子同敌
    await import("../../../domain/rules/content/loadDefaultContent.js");
    const foes = darkStreamFoesOf({ 世界: {} }, { district: "黑风寨", eventId: "e1", riskWeights: { heist: 0.3 } });
    expect(foes.length).toBe(2); // 0.3/0.15=2 名徒众
    expect(foes.every((f) => f.hostile && f.outlawId)).toBe(true);
    expect(darkStreamFoesOf({ 世界: {} }, { district: "黑风寨", eventId: "e1", riskWeights: { heist: 0.1 } }).length).toBe(0); // 权重不够不出
  });
  it("暗流买家只取 outlawGroups 在册据点：黑风寨出有匪区暗流，黑钱 1.5 倍且抬风险权重", async () => {
    await import("../../../domain/rules/content/loadDefaultContent.js");
    const st = mkState();
    let darkHit = null;
    for (let day = 0; day < 20 && !darkHit; day += 1) {
      const r = rollBuyers({ eventId: "e1", day, district: "黑风寨", offers, config: validConfig(), residents, state: st });
      if (r.darkMoney > 0) darkHit = r;
    }
    expect(darkHit).toBeTruthy();
    expect(darkHit.riskWeights.heist).toBeGreaterThan(0);
    const darkBuyer = darkHit.buyers.find((b) => b.dark);
    expect(darkBuyer.outlawId).toBeTruthy();
    expect(darkBuyer.price).toBeGreaterThan(offers.find((o) => o.kind === darkBuyer.kind)?.price || 0);
  });
  it("展位数名额守恒：席位 slots 上限不超卖", () => {
    const st = mkState();
    const many = Array.from({ length: 30 }, (_, i) => ({ name: `住民${i}`, brief: "寻常人家" }));
    const r = rollBuyers({ eventId: "e1", day: 3, district: "鱼定村", offers: [{ kind: "冠名", price: 30 }], config: validConfig(), residents: many, state: st });
    expect(r.buyers.filter((b) => b.kind === "冠名").length).toBeLessThanOrEqual(VENDOR_OFFERS.冠名.slots);
  });
});
