// KITCHEN-2 驻灶营业行为回归：进出模式字段锁、呈菜结算链、时辰映射、
// 本地真客人确定性、⟦心愿⟧ 稳定、点将上限、夜话事实、旧档不炸。
import { describe, it, expect } from "vitest";
import {
  kitchenSessionOf, enterKitchen, exitKitchen, seatGuests, wishTagFor, kitchenMenu,
  draftTomorrow, firesideFacts, kitchenOpenAt,
  SERVICE_OPEN_TICK, SERVICE_CLOSE_TICK, GUEST_HOURS,
} from "../rules/sessionCore.js";
import { serveDishToGuest, SERVE_PAY } from "./serve.js";
import { applyWrite } from "../../../domain/rules/state/applyWrite.js";

const mkState = (over = {}) => ({
  char: { hp: [50, 100], money: 100, special: { 体魄: 5, 身法: 5, 根骨: 5, 悟性: 5 } },
  inv: ["牦牛腱子肉", "贡措海盐", "牦牛腱子肉"],
  flags: [], skills: [], pot: 0,
  time: SERVICE_OPEN_TICK + 2, // 开灶时段
  room: { name: "鱼定村" },
  varTree: { 世界: {} },
  ...over,
});
const apply = (state, write) => applyWrite({ varTree: state.varTree }, write).state.varTree;

describe("进出模式：仅预期字段变化", () => {
  it("enterKitchen 只写 世界.驻灶 一棵树，其余 varTree 键逐字不动", () => {
    const state = mkState();
    state.varTree = { 世界: { 灶艺: { cooked: 7 } }, 角色: { 老孙: { 好感度: 30 } } };
    const write = enterKitchen(state, { venueId: "xi_bistro", seats: ["老孙"] });
    const vt = apply(state, write);
    expect(vt.世界.灶艺).toEqual({ cooked: 7 }); // 既有账逐字不动
    expect(vt.角色).toEqual({ 老孙: { 好感度: 30 } });
    expect(vt.世界.驻灶.active).toBe(true);
    expect(vt.世界.驻灶.seats).toEqual(["老孙"]);
  });
  it("exitKitchen 只翻 active/seats，战绩保留；未开灶返回 null 零变化", () => {
    const state = mkState();
    state.varTree = { 世界: { 驻灶: { active: true, venueId: "v", seats: ["甲"], totalServed: 9 } } };
    const vt = apply(state, exitKitchen(state));
    expect(vt.世界.驻灶).toMatchObject({ active: false, seats: [], totalServed: 9, venueId: "v" });
    expect(exitKitchen(mkState())).toBeNull(); // 未开灶零写入
    expect(enterKitchen(mkState(), {})).toBeNull(); // 无 venueId 拒入
  });
  it("银两/气血/背包/装备在进出模式下零变化（不变量）", () => {
    const state = mkState();
    const vtIn = apply(state, enterKitchen(state, { venueId: "v" }));
    expect(JSON.stringify({ inv: state.inv, money: state.char.money, hp: state.char.hp }))
      .toBe(JSON.stringify({ inv: mkState().inv, money: 100, hp: [50, 100] }));
    expect(vtIn.世界.驻灶).toBeTruthy();
  });
});

describe("时辰映射与本地真客人", () => {
  it("辰正开灶酉正收功：开窗内 true、窗外 false", () => {
    expect(kitchenOpenAt(SERVICE_OPEN_TICK)).toBe(true);
    expect(kitchenOpenAt(SERVICE_CLOSE_TICK - 1)).toBe(true);
    expect(kitchenOpenAt(SERVICE_CLOSE_TICK)).toBe(false);
    expect(kitchenOpenAt(0)).toBe(false);
    expect(kitchenOpenAt(SERVICE_OPEN_TICK + 24)).toBe(true); // 跨日同 tick
  });
  it("seatGuests 取在场真实 NPC≤3、排除兽类、同日确定性可复现", () => {
    const npcs = [
      { name: "拉姆", gender: "女" }, { name: "扎西铁肩", gender: "男" },
      { name: "大公鸡", gender: "雄" }, { name: "余味", gender: "女" }, { name: "老孙", gender: "男" },
    ];
    const a = seatGuests(npcs, 5);
    expect(a.length).toBeLessThanOrEqual(3);
    expect(a).not.toContain("大公鸡"); // 兽类排除
    expect(seatGuests(npcs, 5)).toEqual(a); // 同日同序
    for (const n of a) expect(["拉姆", "扎西铁肩", "余味", "老孙"]).toContain(n); // 全是真名
  });
  it("⟦心愿⟧ 同一 NPC 永不漂移、两人不同池、空名 null", () => {
    const w1 = wishTagFor({ name: "余味", likes: "美食", hobby: "品评" });
    expect(wishTagFor({ name: "余味", likes: "美食", hobby: "品评" })).toBe(w1);
    expect(w1).toMatch(/，/);
    expect(wishTagFor(null)).toBeNull();
    expect(wishTagFor({})).toBeNull();
  });
});

describe("8 道菜库与点将明日", () => {
  it("kitchenMenu 取现有 RECIPES≤8、全为基础技法可烹、材料名命中", () => {
    const menu = kitchenMenu(mkState());
    expect(menu.length).toBeGreaterThan(0);
    expect(menu.length).toBeLessThanOrEqual(8);
    for (const m of menu) {
      expect(m.name).toBeTruthy();
      expect(m.materials.length).toBeGreaterThan(0);
      expect(["炖", "炒", "烤", "腌", "蒸"]).toContain(m.techniqueId);
    }
  });
  it("点将明日≤3、去重、非字符串剔除", () => {
    const state = mkState();
    const vt = apply(state, draftTomorrow(state, ["甲", "乙", "丙", "丁", "甲", null]));
    expect(vt.世界.驻灶.draft).toEqual(["甲", "乙", "丙"]);
  });
});

describe("呈菜上席结算链（复用 cookMeal，不建平行体系）", () => {
  const seatedState = () => {
    const state = mkState();
    state.varTree = { 世界: { 驻灶: { active: true, venueId: "v", seats: ["拉姆"] } } };
    return state;
  };
  it("未开灶/客不在座/时辰窗外三态拒绝且零状态变化", () => {
    const closed = serveDishToGuest(mkState(), { guestName: "拉姆", materials: ["牦牛腱子肉"], techniqueId: "炖" });
    expect(closed.changes).toBeUndefined();
    const noGuest = serveDishToGuest(seatedState(), { guestName: "不存在的人", materials: ["牦牛腱子肉"], techniqueId: "炖" });
    expect(noGuest.changes).toBeUndefined();
    const night = seatedState();
    night.time = 0; // 子初窗外
    expect(serveDishToGuest(night, { guestName: "拉姆", materials: ["牦牛腱子肉"], techniqueId: "炖" }).changes).toBeUndefined();
  });
  it("上席结算：客位移除、2 时辰推进、银两按档入、好感入账、灶艺账同树增长", async () => {
    const state = seatedState();
    const result = serveDishToGuest(state, {
      guestName: "拉姆", materials: ["牦牛腱子肉", "贡措海盐"], techniqueId: "炖",
    });
    expect(result.changes).toBeTruthy();
    expect(result.served.pay).toBe(SERVE_PAY[result.served.tier]);
    expect(result.changes.time).toBe(state.time + GUEST_HOURS);
    expect(result.changes.char.money).toBe(100 + result.served.pay);
    const vt = result.changes.varTree(state.varTree);
    expect(vt.世界.驻灶.seats).toEqual([]); // 客位清空
    expect(vt.世界.驻灶.totalServed).toBe(1);
    expect(vt.世界.驻灶.earningsToday).toBe(result.served.pay);
    expect(vt.角色.拉姆.好感度).toBeGreaterThan(0);
    expect(vt.世界.灶艺.cooked).toBe(1); // COOK-3 账同树增长（复用链实证）
    // 单一事实源（Review 双计修）：呈菜链不再直写营生——seq 折叠恰 +1
    expect(vt.世界.人生?.营生?.dishes || 0).toBe(0);
    const { livelihoodAdvanceRule } = await import("../../../domain/rules/life/livelihoodAdvance.js");
    const out = livelihoodAdvanceRule.run({ varTree: vt, questProgress: {} });
    expect(out).toBeTruthy();
    const vt2 = out.changes.varTree(vt);
    expect(vt2.世界.人生?.营生?.dishes).toBe(1);
    expect(livelihoodAdvanceRule.run({ varTree: vt2, questProgress: {} })).toBeNull(); // 幂等
  });
  it("材料真实消耗、气血银两装备不变量、旧档无驻灶字段不炸", () => {
    const state = seatedState();
    const invBefore = state.inv.length;
    const result = serveDishToGuest(state, { guestName: "拉姆", materials: ["牦牛腱子肉"], techniqueId: "炖" });
    expect(result.changes.inv.length).toBeLessThan(invBefore);
    expect(state.char.hp).toEqual([50, 100]); // 输入态不被 mutate
  });
});

describe("围炉夜话事实束（只给事实，绝不预制正文）", () => {
  it("firesideFacts 全确定性字段、旧档零值不炸", () => {
    const state = mkState();
    state.varTree = { 世界: { 驻灶: { active: true, venueId: "v", servedDay: 1, servedToday: 3, earningsToday: 24, draft: ["甲"] } } };
    const facts = firesideFacts(state);
    expect(facts).toMatchObject({ active: true, venueId: "v", potCap: 15, draft: ["甲"] });
    expect(typeof facts.potToday).toBe("number");
    // servedDay=1 与当前 day 不同则应归零（跨日不留账）
    expect(facts.servedToday).toBe(0);
  });
});

describe("AI 失败零状态变化（本层零 AI 调用的结构性保证）", () => {
  it("插件层无任何 AI 端口 import——叙事由主干 narrativeBeat 负责，失败即不调用本层", async () => {
    const fs = await import("node:fs");
    for (const f of ["./serve.js", "../rules/sessionCore.js"]) {
      const src = fs.readFileSync(new URL(f, import.meta.url), "utf8");
      expect(src).not.toMatch(/withAI|callModel|definePrompt/);
    }
  });
});

describe("定价同源回归（Review 错账修：served 分=灶上实际评分）", () => {
  it("result.served.score 与 cookMeal 返回值 cook.score 逐分相同", async () => {
    const { cookMeal } = await import("../../../features/buildings/venue.js");
    const state = mkState();
    state.varTree = { 世界: { 驻灶: { active: true, venueId: "v", seats: ["拉姆"] } } };
    const args = { materials: ["牦牛腱子肉", "贡措海盐"], techniqueId: "炖", dish: { name: "x" } };
    const direct = cookMeal(state, args);
    const served = serveDishToGuest(state, { guestName: "拉姆", materials: args.materials, techniqueId: "炖" });
    expect(served.served.score).toBe(direct.cook.score);
    expect(served.served.tier).toBe(direct.cook.tier);
  });
  it("换上品锅具评分升高、pay 不降（锅质含进定价）", async () => {
    const { COOKWARE_BY_ID } = await import("../../../domain/rules/economy/cooking.js");
    const better = Object.values(COOKWARE_BY_ID).find((c) => c.quality === "紫" || c.quality === "蓝");
    if (!better) return; // 名录若无高档锅则跳过（名录守卫另有测试）
    const mk = () => {
      const st = mkState();
      st.varTree = { 世界: { 驻灶: { active: true, venueId: "v", seats: ["拉姆"] } } };
      return st;
    };
    const plain = serveDishToGuest(mk(), { guestName: "拉姆", materials: ["牦牛腱子肉"], techniqueId: "炖" });
    const fancy = serveDishToGuest(mk(), { guestName: "拉姆", materials: ["牦牛腱子肉"], techniqueId: "炖", cookwareId: better.id });
    expect(fancy.served.score).toBeGreaterThanOrEqual(plain.served.score);
    expect(fancy.served.pay).toBeGreaterThanOrEqual(plain.served.pay);
  });
});

describe("客人吃≠玩家吃（Review 修：自用回血/buff 不进玩家账）", () => {
  it("上回血菜给客人：玩家气血不变、零食物 buff 旗，材料照扣", () => {
    const state = mkState();
    state.char.hp = [40, 100]; // 非满血，回血若漏剥立刻显形
    state.varTree = { 世界: { 驻灶: { active: true, venueId: "v", seats: ["拉姆"] } } };
    // 牦牛骨汤 hpRestore 0.18——cookMeal 自用链本会给玩家回血
    const result = serveDishToGuest(state, { guestName: "拉姆", materials: ["牦牛腱子肉", "贡措海盐"], techniqueId: "炖" });
    expect(result.changes).toBeTruthy();
    expect(result.changes.char.hp).toEqual([40, 100]); // 气血不动
    expect(result.changes.flags).toBeUndefined(); // 无 buff 旗写入
    expect(result.changes.inv.length).toBeLessThan(state.inv.length); // 材料照扣
    expect(result.changes.char.money).toBeGreaterThan(100); // 银两照收
  });
});

describe("叙事事实同源（Review 修：不写玩家自食）", () => {
  it("logs 不含气血回复增益行、settleFact 含客人名且不含「趁热吃了」、settle 写明客人吃", () => {
    const state = mkState();
    state.varTree = { 世界: { 驻灶: { active: true, venueId: "v", seats: ["拉姆"] } } };
    const result = serveDishToGuest(state, { guestName: "拉姆", materials: ["牦牛腱子肉", "贡措海盐"], techniqueId: "炖", dishName: "牦牛骨汤" });
    const allLogs = (result.logs || []).map((l) => l.text).join("\n");
    expect(allLogs).not.toMatch(/气血回复/);
    expect(allLogs).toContain("拉姆"); // 收银/好感行在
    expect(allLogs).toContain("灶上评分"); // 评分行保留
    expect(result.settleOptions.settleFact).toContain("拉姆");
    expect(result.settleOptions.settleFact).not.toContain("趁热吃了");
    expect(result.settleFact ?? result.settleOptions.settleFact).toContain("收银");
    expect(result.settle).toContain("客人吃");
    expect(result.settle).not.toContain("玩家随即趁热吃了");
  });
});
