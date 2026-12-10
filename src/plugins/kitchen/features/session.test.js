// KITCHEN-2 驻灶营业行为回归：进出模式字段锁、契约新字段双写、时辰映射、
// 本地真客人确定性、⟦心愿⟧ 稳定、点将上限、夜话事实、旧档不炸。
import { describe, it, expect } from "vitest";
import {
  kitchenSessionOf, enterKitchen, exitKitchen, seatGuests, wishTagFor, kitchenMenu,
  draftTomorrow, firesideFacts, kitchenOpenAt,
  SERVICE_OPEN_TICK, SERVICE_CLOSE_TICK, GUEST_HOURS,
} from "../rules/sessionCore.js";
import { readStove } from "../../../domain/rules/kitchen/qizaoLedger.js";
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
    for (const f of ["../rules/sessionCore.js"]) {
      const src = fs.readFileSync(new URL(f, import.meta.url), "utf8");
      expect(src).not.toMatch(/withAI|callModel|definePrompt/);
    }
  });
});

describe("开灶出灶双写契约新字段（起灶统一 W4-1）", () => {
  it("enterKitchen 写 atStove/service/queue/served，readStove 读到人在灶前且在营", () => {
    const state = mkState();
    const vt = apply(state, enterKitchen(state, { venueId: "v", seats: ["甲", "乙"] }));
    expect(vt.世界.驻灶).toMatchObject({ active: true, seats: ["甲", "乙"], atStove: true, service: "open", queue: ["甲", "乙"], served: 0 });
    expect(readStove(vt)).toMatchObject({ atStove: true, service: "open", queue: ["甲", "乙"], served: 0 });
  });
  it("野炊收灶留下 atStove:false 后再开灶，照样站到灶前（不被新字段挡住）", () => {
    const state = mkState();
    state.varTree = { 世界: { 驻灶: { atStove: false, service: "closed", queue: [], served: 0, dishStore: [{ seq: 1, name: "菜" }] } } };
    const vt = apply(state, enterKitchen(state, { venueId: "v", seats: ["甲"] }));
    expect(readStove(vt)).toMatchObject({ atStove: true, queue: ["甲"] });
    expect(vt.世界.驻灶.dishStore).toEqual([{ seq: 1, name: "菜" }]); // 菜库不动
  });
  it("exitKitchen 写回 atStove:false、service closed、queue 清空，战绩与菜库保留", () => {
    const state = mkState();
    state.varTree = { 世界: { 驻灶: { active: true, venueId: "v", seats: ["甲"], atStove: true, service: "open", queue: ["甲"], served: 1, totalServed: 4, dishStore: [{ seq: 2 }] } } };
    const vt = apply(state, exitKitchen(state));
    expect(vt.世界.驻灶).toMatchObject({ active: false, atStove: false, service: "closed", queue: [], served: 0, totalServed: 4, dishStore: [{ seq: 2 }] });
    expect(readStove(vt).atStove).toBe(false);
  });
});
