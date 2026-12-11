import { describe, it, expect } from "vitest";
import { storedDishItems, takeDishFromBox, eatDishFromBox, eatPackedDish, isStoredDishItem } from "./dishBag.js";

const tree = (store) => ({ 世界: { 驻灶: { dishStore: store } } });
const dish = (seq, portions = 2, base = 40) => ({ seq, name: `菜${seq}`, materials: [], techniqueId: "炖", cookwareId: "jiutieguo", base, portions, by: "玩家" });

describe("背包食品栏：食盒即菜库", () => {
  it("菜库每样菜列成一件食盒物件，带份数、菜品档与品阶", () => {
    const items = storedDishItems(tree([dish(1, 2, 40), dish(2, 1, 90)]));
    expect(items.map((it) => it.name)).toEqual(["菜1", "菜2"]);
    expect(items[0]).toMatchObject({ dishBox: true, dishSeq: 1, portions: 2, category: "food" });
    expect(items[1].quality).not.toBe(items[0].quality);
    expect(isStoredDishItem(items[0])).toBe(true);
    expect(isStoredDishItem({ name: "菜1" })).toBe(false);
  });

  it("送人前端出一份：菜库扣一份，背包多一件带 id 的打包菜", () => {
    const state = { time: 30, inv: [], varTree: tree([dish(1, 2)]) };
    const res = takeDishFromBox(state, 1);
    expect(res.item.id).toBeTruthy();
    expect(res.item.tags).toContain("打包菜");
    expect(res.changes.inv).toHaveLength(1);
    expect(res.changes.varTree(state.varTree).世界.驻灶.dishStore[0].portions).toBe(1);
    expect(takeDishFromBox(state, 9).refuse).toBeTruthy();
  });

  it("吃食盒里的菜回血、扣一份；末一份吃完就除名", () => {
    const state = { time: 30, inv: [], char: { hp: [50, 100] }, varTree: tree([dish(1, 1)]) };
    const res = eatDishFromBox(state, 1);
    expect(res.changes.char.hp[0]).toBeGreaterThan(50);
    expect(res.changes.varTree(state.varTree).世界.驻灶.dishStore).toEqual([]);
    expect(res.logs[0].text).toContain("菜1");
  });

  it("包袱里的打包菜也能吃", () => {
    const item = { id: "p1", name: "打包的菜", tags: ["食品", "打包菜"], techniqueId: "蒸" };
    const res = eatPackedDish({ inv: [item], char: { hp: [10, 100] } }, item);
    expect(res.changes.inv).toEqual([]);
    expect(res.changes.char.hp[0]).toBeGreaterThan(10);
  });
});
