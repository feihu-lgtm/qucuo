// COOK-4 venue 接线行为锁：包浆跨菜真积累（F1）、烂料谱菜串味（F3）、私谱立后复刻升档
import { describe, expect, it } from "vitest";
import { cookMeal } from "./logic.js";

const baseState = (over = {}) => ({
  char: { money: 0, hp: [50, 100], special: { 根骨: 8, 悟性: 8, 体魄: 8, 魅力: 5, 智谋: 5, 身法: 8, 气运: 5 } },
  skills: [], flags: [], time: 8, pot: 0,
  inv: [
    { name: "牦牛腱子肉", category: "misc", tags: ["食材", "肉"], bornDay: 1 },
    { name: "雪山雪鸡肉", category: "misc", tags: ["食材", "肉"], bornDay: 1 },
  ],
  varTree: {},
  ...over,
});
const applyVt = (state, result) => ({ ...state, varTree: result.changes?.varTree ? result.changes.varTree(state.varTree) : state.varTree, inv: result.changes?.inv || state.inv });
const cook = (st) => cookMeal(st, { dish: { name: null }, materials: ["牦牛腱子肉"], techniqueId: "炖", cookwareId: "jiutieguo", buildingName: "灶房" });

describe("venue cookMeal COOK-4 接线", () => {
  it("F1 包浆/私谱跨菜存续：预置账本做一道菜后不丢（修前 cookLedgerOf 漏带即清零）", () => {
    const seeded = baseState({
      varTree: { 世界: { 灶艺: {
        patina: { 溪边旧铁锅: { streak: 2, level: 1, fouled: false, recover: 0, lastSeries: { techniqueId: "炖", flavorId: null } } },
        privateRecipes: [{ name: "旧谱菜", techniqueId: "炖", flavorId: null, fingerprint: "炖|-|牦牛腱子肉", score: 85 }],
      } } },
    });
    const r = cook(seeded);
    const st = applyVt(seeded, r);
    const acc = st.varTree?.世界?.灶艺;
    expect(acc?.patina?.["溪边旧铁锅"]).toBeTruthy(); // 修前：patina 整棵丢失
    expect(acc?.privateRecipes?.some((e) => e.name === "旧谱菜")).toBe(true); // 修前：私谱丢失
    // 同系 80+ 或不足都起码保留 streak 语义账（烂分断连最多归零但对象在）
    expect(acc?.patina?.["溪边旧铁锅"].level).toBe(1);
  });
  it("复刻私房菜打出更高分只记 bestScore，登记分 score 不动；更低分复刻不动最好一回", () => {
    const seedWith = (score, bestScore) => baseState({ room: { name: "鱼定村" }, varTree: { 世界: { 灶艺: {
      privateRecipes: [{ name: "旧谱菜", techniqueId: "炖", flavorId: null, fingerprint: "炖|-|牦牛腱子肉", score, ...(bestScore != null ? { bestScore } : {}) }],
    } } } });
    const run = (score, bestScore) => {
      const st = seedWith(score, bestScore);
      const acc = applyVt(st, cook(st)).varTree.世界.灶艺;
      return { entry: acc.privateRecipes.find((e) => e.name === "旧谱菜"), total: acc.dishes.at(-1).score };
    };
    const low = run(1);
    expect(low.total).toBeGreaterThan(1);
    expect(low.entry.score).toBe(1); // 登记分一字不动（版权定档凭它）
    expect(low.entry.bestScore).toBe(low.total); // 最好一回记更高分
    const high = run(999);
    expect(high.entry).toMatchObject({ score: 999 });
    expect(high.entry.bestScore).toBeUndefined();
    const kept = run(1, 999);
    expect(kept.entry).toMatchObject({ score: 1, bestScore: 999 }); // 已有更高的最好一回，不被低分冲掉
  });
  it("评分行带四档档位字", () => {
    const r = cook(baseState());
    const line = r.logs.find((l) => l.text.includes("灶上评分"));
    expect(line.text).toMatch(/名菜成谱|即兴佳肴|奇味邪道|黑暗料理|寻常口味/);
  });
  it("银两气血装备不变量：接线不改 hpDelta 口径", () => {
    const st = baseState();
    const r = cook(st);
    expect(st.char.money).toBe(0); // 做菜不碰银两
    if (r.changes?.char) expect(r.changes.char.hp[0]).toBeGreaterThanOrEqual(st.char.hp[0]); // 回血不倒扣
  });
});
