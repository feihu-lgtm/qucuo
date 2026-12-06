// KITCHEN-1 接线行为回归：做菜练十一艺入同棵灶艺账、跨档反哺 FIFO、旧档不炸
import { describe, it, expect } from "vitest";
import { cookMeal } from "./venue.js";
import { cookLedgerOf } from "../../domain/rules/economy/cookArt.js";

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

describe("cookMeal 十一艺接线（同棵 世界.灶艺）", () => {
  it("做菜练对口艺+内功必练，账并入 cookLedgerOf 同树读出", () => {
    const state = mkState();
    const result = cook(state, "炒");
    if (!result.changes) console.log("ERR RESULT:", JSON.stringify(result.logs));
    const vt = result.changes.varTree(state.varTree);
    const ledger = cookLedgerOf({ varTree: vt });
    expect(ledger.arts).toBeTruthy();
    // 七维播种：(体魄5+身法5)*5=50 起点，做菜 +1 单调增长
    expect(ledger.arts.投掷).toBe(51); // 炒归投掷 +1
    expect(ledger.arts.内功).toBe(51); // 必练 +1（根骨5+悟性5）*5=50 起
    expect(ledger.arts.刀法).toBe(50); // 播种底子，未对口不动
    expect(ledger.cooked).toBe(1); // COOK-3 原账同树共存
  });
  it("跨 20 整档反哺入账 FIFO，同档零反哺", () => {
    const state = mkState();
    state.varTree = { 世界: { 灶艺: { arts: { 投掷: 19 } } } };
    const vt = cook(state, "炒").changes.varTree(state.varTree);
    const feeds = cookLedgerOf({ varTree: vt }).待反哺;
    expect(feeds).toHaveLength(1);
    expect(feeds[0]).toMatchObject({ target: "arts", key: "暗器投掷", amount: 5 });
    // 已在 20 档再练：20→21 同档零新增
    const state2 = mkState();
    state2.varTree = { 世界: { 灶艺: { arts: { 投掷: 20 } } } };
    const vt2 = cook(state2, "炒").changes.varTree(state2.varTree);
    expect(cookLedgerOf({ varTree: vt2 }).待反哺).toHaveLength(0);
  });
  it("旧档无灶艺字段不炸，银两/气血不变量", () => {
    const state = mkState();
    state.varTree = {};
    const result = cook(state, "炖");
    const vt = result.changes.varTree(state.varTree);
    expect(cookLedgerOf({ varTree: vt }).arts.内功).toBe(51);
    expect(result.changes.char?.money ?? 100).toBe(100);
  });
});

describe("cookScore 十一艺/旧档逐分对照（COOK-3 零迁移口径）", () => {
  it("ledger.arts 为 null 的旧档：评分与原七维算法逐分一致", async () => {
    const { cookScore } = await import("../../domain/rules/economy/cookArt.js");
    const input = {
      special: { 体魄: 6, 身法: 8, 根骨: 5, 悟性: 7 },
      ledger: { techUses: { 炖: 3 } }, // 无 arts 键
      techniqueId: "炖", cookware: null, items: [], day: 0,
    };
    const score = cookScore(input);
    // 原算法手算：external=clamp((6+8)*5+3*2)=76 internal=clamp((5+7)*5)=60
    expect(score.parts.external).toBe(76);
    expect(score.parts.internal).toBe(60);
  });
  it("有十一艺：外功读对口艺均值、内功读十一艺内功", async () => {
    const { cookScore } = await import("../../domain/rules/economy/cookArt.js");
    const score = cookScore({
      special: { 体魄: 6, 身法: 8, 根骨: 5, 悟性: 7 },
      ledger: { techUses: { 炒: 2 }, arts: { 投掷: 40, 内功: 55 } },
      techniqueId: "炒", cookware: null, items: [], day: 0,
    });
    expect(score.parts.external).toBe(40 + 2 * 2); // 投掷均值 40 + 熟练 4
    expect(score.parts.internal).toBe(55); // 读十一艺内功，不读七维
  });
});

describe("评分断崖回归（首次落账七维播种，Review 修）", () => {
  it("第一次做菜前后 cookScore external/internal 不下降，且旧档首道逐分等于七维算法", async () => {
    const { cookScore } = await import("../../domain/rules/economy/cookArt.js");
    const { seedCulinaryArts } = await import("../../domain/rules/kitchen/culinaryArts.js");
    const special = { 体魄: 6, 身法: 8, 根骨: 5, 悟性: 7 };
    const base = { special, techniqueId: "炖", cookware: null, items: [], day: 0 };
    // 做菜前（旧档无 arts）：七维算法
    const before = cookScore({ ...base, ledger: { techUses: {} } });
    // 第一次做菜后：播种 arts +1 熟练（techUses 炖=1）
    const seeded = seedCulinaryArts(special);
    const after1 = cookScore({ ...base, ledger: { techUses: { 炖: 1 }, arts: { ...seeded, 内功: seeded.内功 + 1 } } });
    expect(after1.parts.external).toBeGreaterThanOrEqual(before.parts.external);
    expect(after1.parts.internal).toBeGreaterThanOrEqual(before.parts.internal);
    // 播种值与七维对齐：播种内功=(5+7)*5=60=七维 internal，外功播种=(6+8)*5=70 与七维(差uses*2)同源
    expect(seeded.内功).toBe(before.parts.internal);
    // 第 N 道单调不降：炖对口内功，每道内功+1 → internal 单调
    const after5 = cookScore({ ...base, ledger: { techUses: { 炖: 5 }, arts: { ...seeded, 内功: seeded.内功 + 5 } } });
    expect(after5.parts.internal).toBeGreaterThanOrEqual(after1.parts.internal);
    expect(after5.parts.external).toBeGreaterThanOrEqual(after1.parts.external);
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
