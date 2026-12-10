// 起灶统一·契约：四棵账读档兜底、旧档读法、菜库条目与上菜去处的形状。
import { describe, expect, it } from "vitest";
import {
  ALMANAC_DAYS, ALMANAC_PATH, BORROW_PATH, DISH_STORE_CAP, FIELD_OWNERS, KITCHEN_EVENTS, ROUND_GUESTS, SERVICE,
  STOVE_PATH, WORKSHOP_PATH, isServeDestination, normalizeDishEntry, readAlmanac, readBorrow, readStove, readWorkshop,
} from "./qizaoLedger.js";

describe("四棵账的路径与字段归属", () => {
  it("路径都挂在 世界 下，各有归属线", () => {
    expect([STOVE_PATH, BORROW_PATH, WORKSHOP_PATH, ALMANAC_PATH].map((p) => p.join("."))).toEqual(["世界.驻灶", "世界.借灶", "世界.工坊", "世界.黄历"]);
    expect(FIELD_OWNERS["驻灶.atStove"]).toBe("营业线");
    expect(FIELD_OWNERS["驻灶.dishStore"]).toBe("做菜线");
    expect(FIELD_OWNERS.借灶).toBe("借灶线");
    expect(Object.values(KITCHEN_EVENTS)).toHaveLength(4);
  });
});

describe("readStove", () => {
  it("空档：不在灶前、未营业、各表皆空", () => {
    const s = readStove(undefined);
    expect(s).toMatchObject({ atStove: false, service: SERVICE.CLOSED, venueId: null, queue: [], served: 0, dishStore: [], snackStore: {}, wishes: {}, roundLog: [], draft: [] });
  });

  it("旧档 active 读作人在灶前、正在营业，seats 读作 queue", () => {
    const s = readStove({ 世界: { 驻灶: { active: true, venueId: "kitchen_laosun", seats: ["老孙", "钱小菱", "崔大葱", "多出来的"] } } });
    expect(s.atStove).toBe(true);
    expect(s.service).toBe(SERVICE.OPEN);
    expect(s.queue).toEqual(["老孙", "钱小菱", "崔大葱"]);
    expect(s.queue.length).toBe(ROUND_GUESTS);
  });

  it("新档以 atStove 与 service 为准，旧字段不再参与", () => {
    const s = readStove({ 世界: { 驻灶: { atStove: true, active: false, service: "bogus", seats: ["甲"], queue: [] } } });
    expect(s.atStove).toBe(true);
    expect(s.service).toBe(SERVICE.CLOSED);
    expect(s.queue).toEqual([]);
  });

  it("菜库只留最近 8 样，份数至少 1；小吃与心愿丢掉坏值", () => {
    const dishStore = Array.from({ length: 10 }, (_, i) => ({ seq: i + 1, name: `菜${i + 1}`, portions: 0 }));
    const s = readStove({ 世界: { 驻灶: { atStove: true, dishStore, snackStore: { 豆花: 3, 坏的: -1 }, wishes: { 钱小菱: "想吃甜的", 空: "" }, served: 9, queue: ["甲"] } } });
    expect(s.dishStore).toHaveLength(DISH_STORE_CAP);
    expect(s.dishStore[0].name).toBe("菜3");
    expect(s.dishStore.every((d) => d.portions === 1)).toBe(true);
    expect(s.snackStore).toEqual({ 豆花: 3 });
    expect(s.wishes).toEqual({ 钱小菱: "想吃甜的" });
    expect(s.served).toBe(1);
  });
});

describe("其余三棵账", () => {
  it("借灶、工坊、黄历空档给默认值，黄历只留 40 天", () => {
    expect(readBorrow({})).toEqual({ borrowed: {}, pending: {} });
    expect(readWorkshop({})).toEqual({ slots: [] });
    const pages = Array.from({ length: 50 }, (_, i) => ({ day: i }));
    const a = readAlmanac({ 世界: { 黄历: { pages } } });
    expect(a.pages).toHaveLength(ALMANAC_DAYS);
    expect(a.pages[0].day).toBe(10);
  });
});

describe("形状", () => {
  it("菜库条目补默认", () => {
    expect(normalizeDishEntry({ name: "回锅肉", materials: ["五花", 3] })).toMatchObject({ name: "回锅肉", materials: ["五花"], by: "玩家", portions: 1, base: 0, parts: null });
  });

  it("上菜去处要有 key、显示名、件数、酒的规则与结算器", () => {
    const ok = { key: "营业", label: "上菜", maxFood: 3, wineRule: "optional", settle: () => ({}) };
    expect(isServeDestination(ok)).toBe(true);
    expect(isServeDestination({ ...ok, maxFood: 0 })).toBe(false);
    expect(isServeDestination({ ...ok, wineRule: "maybe" })).toBe(false);
    expect(isServeDestination({ ...ok, settle: null })).toBe(false);
  });
});
