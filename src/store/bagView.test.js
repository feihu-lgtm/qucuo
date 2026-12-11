import { describe, it, expect } from "vitest";
import { bagSectionOf, bagView, giftableItems } from "./bagView.js";

describe("背包分栏", () => {
  it("按类目与标签分进武器装备、食品、药品、任务道具、杂物", () => {
    expect(bagSectionOf({ category: "weapon" })).toBe("gear");
    expect(bagSectionOf({ category: "armor" })).toBe("gear");
    expect(bagSectionOf({ tags: ["食品", "零嘴"] })).toBe("food");
    expect(bagSectionOf({ tags: ["丹药", "疗伤"] })).toBe("med");
    expect(bagSectionOf({ tags: ["钥匙", "任务"] })).toBe("quest");
    expect(bagSectionOf({ tags: ["炊具"] })).toBe("misc");
    expect(bagSectionOf("半袋青稞")).toBe("misc");
  });

  it("食品栏把菜库算进来；送礼可挑食盒里的菜", () => {
    const varTree = { 世界: { 驻灶: { dishStore: [{ seq: 3, name: "酱香土豆炒牛肉", base: 38, portions: 1 }] } } };
    const inv = [{ id: "s", name: "松子糖", tags: ["食品", "零嘴"] }, { id: "w", name: "青锋剑", category: "weapon" }];
    const view = bagView(inv, 24, varTree);
    expect(view.counts.food).toBe(2);
    expect(view.sections.gear).toEqual([1]);
    expect(giftableItems(inv, varTree).map((it) => it.name)).toContain("酱香土豆炒牛肉");
  });
});
