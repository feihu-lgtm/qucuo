// 起灶统一·契约：面板登记表与右栏菜单登记表。
import { afterEach, describe, expect, it } from "vitest";
import { STOVE_PANEL_SLOTS, registerStoveMenuItem, registerStovePanel, resetStoveRegistry, stoveMenuItems, stovePanelOf } from "./stoveRegistry.js";

afterEach(() => resetStoveRegistry());
const Panel = () => null;

describe("面板登记表", () => {
  it("五个面板位，没登记的位置是空", () => {
    expect(STOVE_PANEL_SLOTS).toEqual(["cook", "serve", "snack", "workshop", "almanac"]);
    expect(stovePanelOf("cook")).toBe(null);
    registerStovePanel("cook", Panel);
    expect(stovePanelOf("cook")).toBe(Panel);
  });

  it("不存在的面板位、不是组件都拒收", () => {
    expect(() => registerStovePanel("bath", Panel)).toThrow();
    expect(() => registerStovePanel("serve", "not a component")).toThrow();
  });
});

describe("右栏菜单登记表", () => {
  it("按排序出，同 key 后登记的替换前一个", () => {
    registerStoveMenuItem({ key: "serve", label: "备餐", order: 30, hotkey: "X", panel: "serve" });
    registerStoveMenuItem({ key: "cook", label: "主厨", order: 10, hotkey: "C", panel: "cook" });
    registerStoveMenuItem({ key: "cook", label: "主厨", order: 5, hotkey: "C", panel: "cook" });
    expect(stoveMenuItems().map((m) => `${m.key}:${m.order}`)).toEqual(["cook:5", "serve:30"]);
  });

  it("缺显示名、缺排序、既无面板也无动作、快捷键撞车都拒收", () => {
    expect(() => registerStoveMenuItem({ key: "a", order: 1, panel: "cook" })).toThrow();
    expect(() => registerStoveMenuItem({ key: "a", label: "甲", panel: "cook" })).toThrow();
    expect(() => registerStoveMenuItem({ key: "a", label: "甲", order: 1 })).toThrow();
    expect(() => registerStoveMenuItem({ key: "a", label: "甲", order: 1, panel: "cook", hotkey: "cc" })).toThrow();
    registerStoveMenuItem({ key: "a", label: "甲", order: 1, panel: "cook", hotkey: "C" });
    expect(() => registerStoveMenuItem({ key: "b", label: "乙", order: 2, action: () => {}, hotkey: "C" })).toThrow(/已被/);
  });
});
