import { describe, expect, it } from "vitest";
import { closeCrime, crimeScene, parleyFailedResult, parleyTerms, rollParley } from "./streetCrime.js";

const active = { id: "crime_鱼定村_10", type: "oppress", perp: "乌拉鬼·尼玛瞎眼", victim: "苏唐", district: "鱼定村", since: 10, until: 12 };
const stateOf = (over = {}) => ({
  time: 11,
  room: { name: "鱼定村", npcs: [{ name: active.perp, levelCap: 3 }, { name: "苏唐" }] },
  char: { money: 200, special: { 魅力: 5, 智谋: 5 } },
  dao: { karma: 0 },
  varTree: { 世界: { 市井恶行: { active } } },
  ...over,
});

describe("市井恶行·交涉", () => {
  it("成算随魅力智谋涨、随恶徒品阶跌，夹在一成到八成半", () => {
    const low = parleyTerms(stateOf({ char: { money: 0, special: { 魅力: 2, 智谋: 2 } } }), active);
    const high = parleyTerms(stateOf({ char: { money: 0, special: { 魅力: 10, 智谋: 10 } } }), active);
    expect(low.odds).toBeGreaterThanOrEqual(0.1);
    expect(high.odds).toBeGreaterThan(low.odds);
    expect(high.odds).toBeLessThanOrEqual(0.85);
  });
  it("破财消灾的价钱按类型与品阶定，钱不够不可选", () => {
    const terms = parleyTerms(stateOf(), active);
    expect(terms.price % 5).toBe(0);
    expect(terms.affordable).toBe(true);
    expect(parleyTerms(stateOf({ char: { money: 1, special: {} } }), active).affordable).toBe(false);
  });
  it("掷骰按恶行定种子，同一桩恶行结果恒定", () => {
    expect(rollParley(active, 0.5)).toBe(rollParley(active, 0.5));
    expect(rollParley(active, 1)).toBe(true);
    expect(rollParley(active, 0)).toBe(false);
  });
  it("说和成功：受害者好感 +5、不结仇、恶行了结", () => {
    const res = closeCrime(stateOf(), active, { outcome: "parley_reason" });
    const tree = res.changes.varTree({ 世界: { 市井恶行: { active } }, 角色: {} });
    expect(tree.世界.市井恶行.active).toBe(null);
    expect(tree.世界.市井恶行.grudges || []).toHaveLength(0);
    expect(tree.角色.苏唐.好感度).toBe(5);
    expect(res.logs[0].text).toContain("平息");
  });
  it("破财消灾：扣银两、不结仇", () => {
    const res = closeCrime(stateOf(), active, { outcome: "parley_pay", price: 45 });
    expect(res.changes.char({ money: 200 }).money).toBe(155);
    expect(res.logs.some((l) => l.text.includes("−45"))).toBe(true);
  });
  it("说和不成：记下失败、不能再交涉，转打后收场写明说和不成", () => {
    const failed = parleyFailedResult(active);
    const tree = failed.changes.varTree({ 世界: { 市井恶行: { active } } });
    expect(tree.世界.市井恶行.active.parley).toBe("failed");
    const st = stateOf({ varTree: tree });
    expect(crimeScene(st).canParley).toBe(false);
    const closed = closeCrime(st, tree.世界.市井恶行.active, { outcome: "brave_lose" });
    expect(closed.logs[0].text).toContain("说和不成");
    expect(closed.logs[0].text).toContain("结了仇");
  });
  it("交涉平息的收场叙事不要求打斗与结仇", () => {
    const res = closeCrime(stateOf(), active, { outcome: "parley_pay", price: 45 });
    expect(res.crimeNarration.request.sys).toContain("不写打斗");
    expect(res.crimeNarration.request.sys).not.toContain("怎么交的手");
    const fought = closeCrime(stateOf(), active, { outcome: "standby" });
    expect(fought.crimeNarration.request.sys).toContain("怎么交的手");
  });
  it("说和不成后只剩迎战；退开按 parley_backdown 收场并结仇", () => {
    const tree = parleyFailedResult(active).changes.varTree({ 世界: { 市井恶行: { active } } });
    const st = stateOf({ varTree: tree });
    const scene = crimeScene(st);
    expect(scene.parleyFailed).toBe(true);
    expect(scene.canAbet).toBe(false);
    const closed = closeCrime(st, tree.世界.市井恶行.active, { outcome: "parley_backdown" });
    expect(closed.logs[0].text).toContain("又收手退开");
    expect(closed.logs[0].text).toContain("结了仇");
  });
});

describe("BATTLE-3 临阵脱逃", () => {
  it("见义勇为半途抽身：恶行得逞、受害者好感 −5、照样结仇", () => {
    const res = closeCrime(stateOf(), active, { outcome: "brave_withdraw" });
    expect(res.logs[0].text).toContain("临阵脱逃");
    expect(res.logs[0].text).toContain("结了仇");
    expect(res.changes.varTree({ 世界: { 市井恶行: { active } }, 角色: {} }).角色.苏唐.好感度).toBe(-5);
  });
});

describe("借刀", () => {
  const withBystanders = (over = {}) => stateOf({
    room: { name: "鱼定村", npcs: [{ name: active.perp, levelCap: 3 }, { name: "苏唐" }, { name: "铁伯", levelCap: 4 }, { name: "泼皮张三", title: "泼皮" }] },
    ...over,
  });
  it("旁人名单不含恶徒、受害者与坏人；说服越高、好感越高越易请动", async () => {
    const { borrowCandidates } = await import("./streetCrime.js");
    const low = borrowCandidates(withBystanders({ char: { special: { 魅力: 2, 智谋: 2 } } }), active);
    expect(low.map((c) => c.name)).toEqual(["铁伯"]);
    const high = borrowCandidates(withBystanders({ char: { special: { 魅力: 10, 智谋: 10 } }, varTree: { 角色: { 铁伯: { 好感度: 80 } }, 世界: { 市井恶行: { active } } } }), active);
    expect(high[0].odds).toBeGreaterThan(low[0].odds);
  });
  it("掷骰确定；掷不中记 failed，可当面说服；说服题面写明心结", async () => {
    const { borrowMarkResult, borrowPersuadeSpec, rollBorrow } = await import("./streetCrime.js");
    expect(rollBorrow(active, "铁伯", 0.5)).toBe(rollBorrow(active, "铁伯", 0.5));
    const tree = borrowMarkResult(active, "铁伯", "failed").changes.varTree({ 世界: { 市井恶行: { active } } });
    expect(tree.世界.市井恶行.active.borrow.铁伯).toBe("failed");
    expect(borrowPersuadeSpec(withBystanders(), active, "铁伯").knot).toContain("惹祸上身");
  });
  it("看他出手：确定性一架，收场写明借刀之人", async () => {
    const { proxyBout } = await import("./streetCrime.js");
    const out = proxyBout(active, { helperNpc: { levelCap: 9 }, perpNpc: { levelCap: 1 } });
    expect(out).toBe("proxy_win");
    const closed = closeCrime(stateOf(), active, { outcome: out, helper: "铁伯" });
    expect(closed.logs[0].text).toContain("你说动铁伯出手");
    expect(closed.changes.varTree({ 世界: { 市井恶行: { active } }, 角色: {} }).角色.铁伯.好感度).toBe(2);
  });
  it("与他同去打完，收场写并肩出手", () => {
    expect(closeCrime(stateOf(), active, { outcome: "brave_win", helper: "铁伯" }).logs[0].text).toContain("你与铁伯并肩出手");
  });
  it("嫉恶如仇的侠义旁人不被误筛为恶徒", async () => {
    const { borrowCandidates } = await import("./streetCrime.js");
    const st = withBystanders({
      room: {
        name: "鱼定村",
        npcs: [
          { name: active.perp, levelCap: 3 },
          { name: "苏唐" },
          { name: "裴炽野", archetype: "chivalrous", brief: "剑客，嫉恶如仇", levelCap: 5 },
          { name: "泼皮张三", title: "泼皮" },
        ],
      },
    });
    expect(borrowCandidates(st, active).map((c) => c.name)).toEqual(["裴炽野"]);
  });
  it("玩家走到同城别的子房间后，不能再借原房间的旁人", async () => {
    const { borrowCandidates } = await import("./streetCrime.js");
    const innerActive = { ...active, district: "锦官城", inner: "城门" };
    const st = stateOf({
      room: { name: "锦官城", npcs: [{ name: active.perp, levelCap: 3 }, { name: "苏唐" }, { name: "铁伯", levelCap: 4 }] },
      innerRoomName: "天下商行",
      varTree: { 世界: { 市井恶行: { active: innerActive } } },
    });
    expect(borrowCandidates(st, innerActive)).toEqual([]);
  });
});

describe("借刀不请恶人", () => {
  it("赫连铸（镇口收过路费的恶汉）不进名单，嫉恶如仇的侠客照常在", async () => {
    const { borrowCandidates } = await import("./streetCrime.js");
    const act = { id: "c9", since: 1, perp: "过路恶徒", victim: "商客", district: "天都镇", inner: null };
    const st = { char: { special: {} }, varTree: {}, room: { name: "天都镇", npcs: [
      { name: "过路恶徒" }, { name: "商客" },
      { name: "赫连铸", levelCap: 2, brief: "堵在镇口收过路费的恶汉", personality: "欺软怕硬，嘴臭，仗着一身蛮力横行" },
      { name: "侠客甲", levelCap: 2, brief: "嫉恶如仇的游侠" },
      { name: "赵镖师", levelCap: 2, brief: "曾遭勒索的镖师" },
    ] } };
    expect(borrowCandidates(st, act).map((c) => c.name)).toEqual(["侠客甲", "赵镖师"]);
  });
});
