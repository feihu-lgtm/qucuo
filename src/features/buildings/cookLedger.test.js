// 灶台接线回归（PR D4 重录）：做菜练十八功、十一艺与潜能退场、裸角色不炸
import { describe, it, expect } from "vitest";
import { cookMeal } from "./venue.js";
import { cookLedgerOf } from "../../domain/rules/economy/cookArt.js";
import { ensureMartialV2 } from "../../domain/rules/combat/martialMigrateV2.js";

const mkState = () => ({
  char: { hp: [50, 100], money: 100, special: { 体魄: 5, 身法: 5, 根骨: 5, 悟性: 5 } },
  inv: ["牦牛腱子肉", "贡措海盐"],
  flags: [],
  skills: [],
  pot: 0,
  time: 10,
  room: { name: "鱼定村" },
  varTree: { 世界: {} },
});
const cook = (state, techniqueId, extra = {}) => cookMeal(state, {
  materials: ["牦牛腱子肉"], techniqueId, cookwareId: "wok_iron",
  dish: { name: "测试菜" }, ...extra,
});

describe("cookMeal 十八功接线（PR D4：厨中十一艺退场）", () => {
  const v2State = () => {
    const st = mkState();
    st.char = ensureMartialV2({ ...st.char, special: { 体魄: 6, 根骨: 5, 身法: 7, 悟性: 4 } }, { isNew: true, skills: [] }).char;
    return st;
  };
  it("做菜练对口外功 + 内功必练（练功日志进灶艺同棵世界树），不再写十一艺与待反哺、不给潜能", () => {
    const state = v2State();
    const result = cook(state, "炒");
    expect(result.changes.char.martialDims.arts.暗器投掷).toBe(state.char.martialDims.arts.暗器投掷 + 1);
    expect(result.changes.char.martialDims.dims.内功).toBe(state.char.martialDims.dims.内功 + 1);
    const vt = result.changes.varTree(state.varTree);
    const ledger = cookLedgerOf({ varTree: vt });
    expect(ledger.arts ?? null).toBeNull();
    expect(ledger.待反哺 ?? []).toEqual([]);
    expect(ledger.cooked).toBe(1);
    expect(vt.世界.练功日志.used).toMatchObject({ 暗器投掷: 1, 内功: 1 });
    expect(result.changes.pot).toBeUndefined();
  });
  it("没有十八功的裸角色只出菜不练，不炸", () => {
    const state = mkState();
    state.varTree = {};
    const result = cook(state, "炖");
    expect(result.changes.varTree(state.varTree).世界.练功日志).toBeUndefined();
    expect(result.changes.char?.money ?? 100).toBe(100);
  });
});

describe("cookScore 读十八功；裸调用按七维折百兜底", () => {
  it("没有十八功的裸调用：与七维算法逐分一致", async () => {
    const { cookScore } = await import("../../domain/rules/economy/cookArt.js");
    const score = cookScore({
      special: { 体魄: 6, 身法: 8, 根骨: 5, 悟性: 7 },
      ledger: { techUses: { 炖: 3 } }, techniqueId: "炖", cookware: null, items: [], day: 0,
    });
    expect(score.parts.external).toBe(76);
    expect(score.parts.internal).toBe(60);
  });
  it("旧账里残留的十一艺不再参与评分", async () => {
    const { cookScore } = await import("../../domain/rules/economy/cookArt.js");
    const md = ensureMartialV2({ special: { 体魄: 6, 根骨: 5, 身法: 7, 悟性: 4 } }, { isNew: true, skills: [] }).char.martialDims;
    const score = cookScore({
      special: {}, ledger: { techUses: { 炒: 2 }, arts: { 投掷: 40, 内功: 55 } },
      techniqueId: "炒", cookware: null, items: [], day: 0, martialDims: md,
    });
    expect(score.parts.external).toBe(md.arts.暗器投掷 + 2 * 2);
    expect(score.parts.internal).toBe(md.dims.内功);
  });
});

describe("掌勺梯子记账（Review 修：出菜入营生账，否则永不晋升）", () => {
  it("独立出菜单一事实源：venue 不直写营生，seq 折叠后 dishes 恰 +1（Review 双计修）", async () => {
    const { readLivelihood } = await import("../../domain/rules/life/livelihood.js");
    const { livelihoodAdvanceRule } = await import("../../domain/rules/life/livelihoodAdvance.js");
    const state = mkState();
    const vt = cook(state, "炒").changes.varTree(state.varTree);
    // venue 直写已拆：做菜当场营生计数不动
    expect(readLivelihood(vt).dishes).toBe(0);
    // 世界规则按出菜流水 seq 折叠：恰 +1 不双计
    const out = livelihoodAdvanceRule.run({ varTree: vt, questProgress: {} });
    const vt2 = out.changes.varTree(vt);
    const lv = readLivelihood(vt2);
    expect(lv.dishes).toBe(1);
    expect(lv.dishScoreTotal).toBeGreaterThan(0);
    // 第二道同链恰 2；规则重跑零变化（幂等）
    const state2 = { ...state, varTree: vt2 };
    const vt3 = cook(state2, "炒").changes.varTree(vt2);
    const out2 = livelihoodAdvanceRule.run({ varTree: vt3, questProgress: {} });
    const vt4 = out2.changes.varTree(vt3);
    expect(readLivelihood(vt4).dishes).toBe(2);
    expect(livelihoodAdvanceRule.run({ varTree: vt4, questProgress: {} })).toBeNull();
  });
});
