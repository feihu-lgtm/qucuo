// 起灶统一·契约：六个门面对空档都返回安全默认值，有账时如实转出。
import { describe, expect, it } from "vitest";
import { stoveSessionView } from "./stoveSessionView.js";
import { dishStoreView } from "./dishView.js";
import { serveLedgerView } from "./serveView.js";
import { suTangLedgerView } from "./suTangView.js";
import { borrowStateView } from "./borrowView.js";
import { workshopSlotsView } from "./workshopView.js";

describe("空档默认值", () => {
  it("六个门面对空 state 都不炸", () => {
    expect(stoveSessionView({})).toMatchObject({ atStove: false, open: false, current: null, roundSize: 3 });
    expect(dishStoreView({})).toEqual({ dishes: [], capacity: 8, full: false, portions: 0 });
    expect(serveLedgerView({})).toEqual({ wishes: {}, roundLog: [] });
    expect(suTangLedgerView({})).toEqual({ present: false, snacks: {}, draft: [], almanac: [] });
    expect(borrowStateView({}, "kitchen_laosun")).toEqual({ borrowed: false, pending: false });
    expect(workshopSlotsView({})).toEqual({ slots: [] });
  });
});

describe("有账时", () => {
  it("营业门面给出在座的这一位", () => {
    const v = stoveSessionView({ varTree: { 世界: { 驻灶: { atStove: true, service: "open", queue: ["钱小菱", "崔大葱"], served: 1 } } } });
    expect(v.open).toBe(true);
    expect(v.current).toBe("崔大葱");
  });

  it("菜库门面合计份数", () => {
    const v = dishStoreView({ varTree: { 世界: { 驻灶: { dishStore: [{ name: "回锅肉", portions: 2 }, { name: "豆花" }] } } } });
    expect(v.portions).toBe(3);
  });

  it("苏唐在队才算在；派守别处不算", () => {
    const here = { suTang: { unlocked: true, data: { name: "苏唐" } } };
    const away = { suTang: { unlocked: true, stationed: "鱼定村", data: { name: "苏唐" } } };
    expect(suTangLedgerView({ companionState: here }).present).toBe(true);
    expect(suTangLedgerView({ companionState: away }).present).toBe(false);
  });

  it("借灶门面按灶的建筑 id 查", () => {
    const state = { varTree: { 世界: { 借灶: { borrowed: { kitchen_laosun: { day: 3 } }, pending: { kitchen_zuixian: true } } } } };
    expect(borrowStateView(state, "kitchen_laosun")).toEqual({ borrowed: true, pending: false });
    expect(borrowStateView(state, "kitchen_zuixian")).toEqual({ borrowed: false, pending: true });
  });

  it("工坊门面转出槽位", () => {
    expect(workshopSlotsView({ varTree: { 世界: { 工坊: { slots: [{ id: "a" }, null] } } } }).slots).toEqual([{ id: "a" }]);
  });
});
