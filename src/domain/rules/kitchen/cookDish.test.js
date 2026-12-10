// 起灶统一·线 2 做菜规则回归锁：统一 cookDish 契约形状 / 菜库 8 样上限挤出打包入囊 /
// 成菜四用法（自吃/赠人/打包/入库）/ gates 拒做 / 旧档无字段不炸 / seq 只增唯一。
import { describe, expect, it } from "vitest";
import {
  DISH_USES, GIFT_DISH_FAVOR, addToDishStore, consumeStorePortion, cookDish, packedDishItem, useStoredDish,
} from "./cookDish.js";
import { DISH_STORE_CAP, normalizeDishEntry, readStove } from "./qizaoLedger.js";
import { cookLedgerOf } from "../economy/cookArt.js";
import { COOKWARE } from "../economy/cooking.js";

const POT = COOKWARE.find((c) => c.default) || COOKWARE[0];
const mkState = (patch = {}) => ({
  time: 24 * 5 + 3,
  inv: [{ name: "雅江嫩豆腐" }, { name: "大葱" }],
  flags: [],
  char: { hp: [50, 100], special: { 体魄: 5, 身法: 5, 根骨: 5, 悟性: 5 } },
  varTree: { 世界: { 灶艺: {} }, 角色: {} },
  ...patch,
});
const baseArgs = { materials: ["雅江嫩豆腐"], techniqueId: "炖", cookware: POT };

// 应用 applyResult 形状到 state（与 applyResult 同语义，测试侧折叠）
function settle(state, res) {
  let next = { ...state };
  if (res.changes?.varTree) next.varTree = res.changes.varTree(next.varTree);
  if (res.changes?.inv) next.inv = res.changes.inv;
  if (res.changes?.char) next.char = res.changes.char;
  return next;
}

describe("统一 cookDish：gates 拒做", () => {
  it("空料槽拒做零状态", () => {
    const res = cookDish(mkState(), { ...baseArgs, materials: [] });
    expect(res.refuse).toBeTruthy();
    expect(res.changes).toBeUndefined();
  });
  it("未会技法拒做", () => {
    expect(cookDish(mkState(), { ...baseArgs, techniqueId: "不存在的技法" }).refuse).toBeTruthy();
  });
  it("背包无此料拒做", () => {
    expect(cookDish(mkState(), { ...baseArgs, materials: ["龙肝凤髓"] }).refuse).toBeTruthy();
  });
  it("赠人无对象拒做", () => {
    expect(cookDish(mkState(), { ...baseArgs, use: "gift" }).refuse).toBeTruthy();
  });
  it("非法用法拒做", () => {
    expect(cookDish(mkState(), { ...baseArgs, use: "喂狗" }).refuse).toBeTruthy();
  });
  it("四用法枚举恰为自吃/赠人/打包/入库", () => {
    expect([...DISH_USES].sort()).toEqual(["eat", "gift", "pack", "store"]);
  });
});

describe("统一 cookDish：入库默认与契约形状", () => {
  it("默认入库：材料真出背包、菜入库、条目过 normalizeDishEntry 形状", () => {
    const state = mkState();
    const res = cookDish(state, baseArgs);
    expect(res.refuse).toBeUndefined();
    const next = settle(state, res);
    expect(next.inv.some((it) => (it.name || it) === "雅江嫩豆腐")).toBe(false); // 材料消耗
    expect(next.inv.some((it) => (it.name || it) === "大葱")).toBe(true); // 未用料不动
    const store = readStove(next.varTree).dishStore;
    expect(store.length).toBe(1);
    // 契约形状：normalizeDishEntry 幂等——再过一遍逐字段相等
    expect(store[0]).toEqual(normalizeDishEntry(store[0]));
    expect(store[0].name).toContain("炖");
    expect(store[0].materials).toEqual(["雅江嫩豆腐"]);
    expect(store[0].techniqueId).toBe("炖");
    expect(store[0].portions).toBe(1);
  });
  it("seq 与灶艺流水同号且只增：两道连做不撞号（含无据点借灶路径）", () => {
    let state = mkState({ inv: [{ name: "雅江嫩豆腐" }, { name: "雅江嫩豆腐" }] });
    const r1 = cookDish(state, { ...baseArgs, district: "雅江" });
    state = settle(state, r1);
    const r2 = cookDish(state, baseArgs); // 无 district
    state = settle(state, r2);
    expect(r1.dish.seq).not.toBe(r2.dish.seq);
    expect(r2.dish.seq).toBe(r1.dish.seq + 1);
    expect(cookLedgerOf(state).dishSeq).toBe(r2.dish.seq);
    expect(cookLedgerOf(state).dishes.length).toBe(1); // 流水只记有据点者
  });
  it("命中菜谱用谱名、显式 dishName 优先", () => {
    const named = cookDish(mkState(), { ...baseArgs, dishName: "白玉汤" });
    expect(named.dish.name).toBe("白玉汤");
  });
});

describe("菜库 8 样上限与挤出打包入囊", () => {
  const fillStore = (n) => Array.from({ length: n }, (_, i) => normalizeDishEntry({ seq: i + 1, name: `菜${i + 1}`, materials: ["料"], techniqueId: "炖" }));
  it("addToDishStore 满 8 挤出最旧者，不丢菜", () => {
    const full = fillStore(DISH_STORE_CAP);
    const res = addToDishStore(full, normalizeDishEntry({ seq: 99, name: "新菜", materials: ["料"], techniqueId: "炖" }));
    expect(res.store.length).toBe(DISH_STORE_CAP);
    expect(res.evicted.length).toBe(1);
    expect(res.evicted[0].name).toBe("菜1"); // 最旧 FIFO
    expect(res.store.some((d) => d.name === "新菜")).toBe(true);
    expect(res.store.some((d) => d.name === "菜1")).toBe(false);
  });
  it("cookDish 入库满员：挤出菜打包入囊成真实物品、份数随物", () => {
    const full = fillStore(DISH_STORE_CAP).map((d, i) => ({ ...d, portions: 2 }));
    const state = mkState({ varTree: { 世界: { 灶艺: {}, 驻灶: { dishStore: full } }, 角色: {} } });
    const res = cookDish(state, baseArgs);
    const next = settle(state, res);
    const store = readStove(next.varTree).dishStore;
    expect(store.length).toBe(DISH_STORE_CAP);
    expect(store.some((d) => d.name === "菜1")).toBe(false);
    const packedItem = next.inv.find((it) => it.name === "菜1");
    expect(packedItem).toBeTruthy();
    expect(packedItem.tags).toContain("打包菜");
    expect(packedItem.portions).toBe(2); // 挤出份数原样随物
    expect(res.logs.some((l) => l.text.includes("打包入囊"))).toBe(true);
  });
  it("未满 8 样不挤出", () => {
    const res = addToDishStore(fillStore(3), normalizeDishEntry({ seq: 9, name: "新", materials: ["料"], techniqueId: "炖" }));
    expect(res.evicted.length).toBe(0);
    expect(res.store.length).toBe(4);
  });
});

describe("成菜四用法：cookDish 直接用法", () => {
  it("eat 自吃回血不入库", () => {
    const state = mkState();
    const res = cookDish(state, { ...baseArgs, use: "eat" });
    const next = settle(state, res);
    expect(next.char.hp[0]).toBeGreaterThan(50);
    expect(next.char.hp[0]).toBeLessThanOrEqual(100); // 钳上限
    expect(readStove(next.varTree).dishStore.length).toBe(0);
  });
  it("eat 满血钳在上限不破表", () => {
    const state = mkState({ char: { hp: [100, 100], special: { 体魄: 5, 身法: 5, 根骨: 5, 悟性: 5 } } });
    const next = settle(state, cookDish(state, { ...baseArgs, use: "eat" }));
    expect(next.char.hp[0]).toBe(100);
  });
  it("gift 赠人涨人情不入库", () => {
    const state = mkState({ varTree: { 世界: { 灶艺: {} }, 角色: { 卓玛: { 好感度: 10 } } } });
    const res = cookDish(state, { ...baseArgs, use: "gift", target: "卓玛" });
    const next = settle(state, res);
    expect(next.varTree.角色.卓玛.好感度).toBe(10 + GIFT_DISH_FAVOR);
    expect(readStove(next.varTree).dishStore.length).toBe(0);
  });
  it("gift 好感钳 ±100 不破表", () => {
    const state = mkState({ varTree: { 世界: { 灶艺: {} }, 角色: { 卓玛: { 好感度: 99 } } } });
    const next = settle(state, cookDish(state, { ...baseArgs, use: "gift", target: "卓玛" }));
    expect(next.varTree.角色.卓玛.好感度).toBe(100);
  });
  it("pack 打包入囊不入库", () => {
    const state = mkState();
    const next = settle(state, cookDish(state, { ...baseArgs, use: "pack" }));
    const packedItem = next.inv.find((it) => it.tags?.includes("打包菜"));
    expect(packedItem).toBeTruthy();
    expect(readStove(next.varTree).dishStore.length).toBe(0);
  });
});

describe("成菜四用法：useStoredDish 库中菜", () => {
  const storeWith = (entry) => mkState({ varTree: { 世界: { 灶艺: {}, 驻灶: { dishStore: [entry] } }, 角色: { 卓玛: { 好感度: 10 } } } });
  const entry = () => normalizeDishEntry({ seq: 7, name: "炖豆腐", materials: ["雅江嫩豆腐"], techniqueId: "炖", portions: 2 });
  it("库中 eat：份数-1 回血", () => {
    const state = storeWith(entry());
    const res = useStoredDish(state, 7, "eat");
    const next = settle(state, res);
    expect(next.char.hp[0]).toBeGreaterThan(50);
    const store = readStove(next.varTree).dishStore;
    expect(store.length).toBe(1);
    expect(store[0].portions).toBe(1);
  });
  it("份数归零除名", () => {
    const state = storeWith({ ...entry(), portions: 1 });
    const next = settle(state, useStoredDish(state, 7, "eat"));
    expect(readStove(next.varTree).dishStore.length).toBe(0);
  });
  it("库中 gift：人情+4、份数-1", () => {
    const state = storeWith(entry());
    const next = settle(state, useStoredDish(state, 7, "gift", { target: "卓玛" }));
    expect(next.varTree.角色.卓玛.好感度).toBe(10 + GIFT_DISH_FAVOR);
    expect(readStove(next.varTree).dishStore[0].portions).toBe(1);
  });
  it("库中 pack：整份打包入囊、库中除名", () => {
    const state = storeWith(entry());
    const next = settle(state, useStoredDish(state, 7, "pack"));
    const packedItem = next.inv.find((it) => it.name === "炖豆腐");
    expect(packedItem).toBeTruthy();
    expect(packedItem.portions).toBe(1); // 按份打包（吃一份打一份）
    expect(readStove(next.varTree).dishStore[0].portions).toBe(1);
  });
  it("找不到 seq 拒做零状态；store 用法无意义拒做", () => {
    const state = storeWith(entry());
    expect(useStoredDish(state, 999, "eat").refuse).toBeTruthy();
    expect(useStoredDish(state, 7, "store").refuse).toBeTruthy();
    expect(useStoredDish(state, 7, "gift").refuse).toBeTruthy(); // 无对象
  });
});

describe("形状与旧档兜底", () => {
  it("packedDishItem 形状：名字/份数/分数随物", () => {
    const item = packedDishItem({ seq: 1, name: "炖豆腐", materials: ["料"], techniqueId: "炖", portions: 3, base: 72 });
    expect(item).toMatchObject({ name: "炖豆腐", portions: 3, dishScore: 72, category: "misc" });
    expect(item.tags).toContain("食品");
  });
  it("consumeStorePortion 找不到返 null", () => {
    expect(consumeStorePortion([], 1)).toBeNull();
  });
  it("旧档无驻灶字段不炸：cookDish 入库从零起库", () => {
    const legacy = mkState({ varTree: { 世界: { 灶艺: {} } } });
    const res = cookDish(legacy, baseArgs);
    const next = settle(legacy, res);
    expect(readStove(next.varTree).dishStore.length).toBe(1);
  });
  it("旧档 char 无 hp 不炸", () => {
    const legacy = mkState({ char: { special: { 体魄: 5, 身法: 5, 根骨: 5, 悟性: 5 } } });
    const res = cookDish(legacy, { ...baseArgs, use: "eat" });
    expect(res.refuse).toBeUndefined();
    expect(res.changes.char.hp[1]).toBe(100);
  });
});
