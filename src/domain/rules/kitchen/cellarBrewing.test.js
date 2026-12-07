// COOK-7A 溪边酒窖跨日酿造行为回归
import { describe, it, expect } from "vitest";
import { CATALOG_INDEX as CATALOG } from "../../data/items/catalog.js";
import {
  CELLAR_RECIPES, cellarBrewingRule, probeCellarDown, settleCellarDown, probeCellarUp, settleCellarUp,
  tickCellar, neigongOf, dueDayOf, recipeOf, cellarOf, hasDistiller, DISTILLER_ITEM,
} from "./cellarBrewing.js";
import { battleItemKind, listBattleItems } from "../combat/battleItems.js";

const baseState = (over = {}) => ({
  time: 240, // day 10
  inv: [],
  room: { name: "灶房" },
  char: { special: { 根骨: 5, 悟性: 5, 体魄: 5, 身法: 5 } },
  varTree: { 世界: {} },
  companionState: { suTang: { unlocked: true } },
  ...over,
});
const withInv = (s, names) => ({ ...s, inv: names.map((n) => ({ name: n })) });

describe("cellarBrewing 配方表与名录锁", () => {
  it("18 配方确定性：result/基底/曲全在 CATALOG", () => {
    expect(CELLAR_RECIPES).toHaveLength(18);
    expect(new Set(CELLAR_RECIPES.map((r) => r.id)).size).toBe(18);
    for (const r of CELLAR_RECIPES) {
      expect(CATALOG[r.result], r.result).toBeTruthy();
      expect(CATALOG[r.base], r.base).toBeTruthy();
      expect(CATALOG[r.qu], r.qu).toBeTruthy();
    }
    expect(CATALOG[DISTILLER_ITEM]).toBeTruthy();
    expect(CATALOG["酸败酒"]).toBeTruthy();
  });
  it("成品酒 tags 口径：全带 酒；药酒系另带 药酒", () => {
    for (const r of CELLAR_RECIPES) {
      const tags = CATALOG[r.result].tags || [];
      expect(tags, r.result).toContain("酒");
      if (r.family === "药酒") expect(tags).toContain("药酒");
      else expect(tags).not.toContain("药酒");
    }
  });
  it("米酒系全部带 米酒 tag、非米酒系不带", () => {
    const familyByResult = Object.fromEntries(CELLAR_RECIPES.map((r) => [r.result, r.family]));
    for (const [result, family] of Object.entries(familyByResult)) {
      const tags = CATALOG[result].tags || [];
      if (family === "米酒") expect(tags, result).toContain("米酒");
      else expect(tags, result).not.toContain("米酒");
    }
    // 覆盖到酸败酒不计
    expect((CATALOG["酸败酒"].tags || []).includes("米酒")).toBe(false);
  });
});

describe("下坛：地点闸与料闸拒绝零状态", () => {
  const rice = { recipeId: "brew_dm_tian" }; // 蜀南大米+甜酒曲
  it("不在灶房拒绝且零状态", () => {
    const s = withInv(baseState({ room: { name: "客房" } }), ["蜀南大米", "甜酒曲"]);
    expect(probeCellarDown(s, rice).pass).toBe(false);
    const out = settleCellarDown(s, rice);
    expect(out.changes.varTree).toBeUndefined();
    expect(out.changes.inv).toBeUndefined();
  });
  it("缺料/缺曲拒绝零状态", () => {
    const s = baseState();
    expect(probeCellarDown(s, rice).pass).toBe(false);
    const out = settleCellarDown(withInv(s, ["蜀南大米"]), rice);
    expect(out.changes.inv).toBeUndefined();
  });
  it("蒸馏配方无锦官城蒸馏器拒绝；有器则下坛成功且扣料", () => {
    const noDist = withInv(baseState(), ["鱼定村青稞", "大曲"]);
    expect(probeCellarDown(noDist, { recipeId: "dist_qk_da" }).pass).toBe(false);
    const yes = withInv(baseState(), ["鱼定村青稞", "大曲", DISTILLER_ITEM]);
    expect(hasDistiller(yes)).toBe(true);
    const probe = probeCellarDown(yes, { recipeId: "dist_qk_da" });
    expect(probe.pass).toBe(true);
    const out = settleCellarDown(yes, { recipeId: "dist_qk_da" });
    expect(out.changes.inv.map((i) => i.name)).toEqual([DISTILLER_ITEM]); // 基底与曲扣掉，蒸馏器不消耗
    const prev = baseState().varTree;
    const vt = out.changes.varTree(prev);
    const tanks = cellarOf(vt).tanks;
    expect(tanks).toHaveLength(1);
    expect(tanks[0].recipeId).toBe("dist_qk_da");
    expect(tanks[0].dueDay).toBe(14); // 内功=(5+5)*5=50→白酒非米酒系不立等，-1→5-1=4→dueDay 14
  });
});

describe("内功催酿", () => {
  const rice = recipeOf("brew_dm_tian"); // 米酒 ageDays 2
  const yellow = recipeOf("brew_dm_mai"); // 黄酒 ageDays 4
  it("内功≥50 米酒立等可取", () => {
    expect(dueDayOf(rice, 50, 10)).toBe(10);
    expect(dueDayOf(rice, 49, 10)).toBe(12); // ageDays 2 无催酿
  });
  it("内功档位：≥80 -2 日、≥50 -1 日、下限 1 日", () => {
    expect(dueDayOf(yellow, 30, 10)).toBe(14);
    expect(dueDayOf(yellow, 55, 10)).toBe(13);
    expect(dueDayOf(yellow, 90, 10)).toBe(12);
    expect(dueDayOf(rice, 90, 10)).toBe(10); // 立等优先于 -2
  });
  it("neigongOf：灶艺账优先，旧档无账按七维播种推导", () => {
    expect(neigongOf({ varTree: { 世界: { 灶艺: { arts: { 内功: 66 } } } }, char: { special: {} } })).toBe(66);
    expect(neigongOf({ varTree: { 世界: {} }, char: { special: { 根骨: 6, 悟性: 4 } } })).toBe(50);
  });
});

describe("起坛与错期降质变味", () => {
  const setupTank = (state, recipeId = "brew_qk_tian", dueDay = 10) => ({
    ...state,
    varTree: { 世界: { 酒窖: { tanks: [{ id: "tk1", recipeId, downDay: 8, dueDay, state: "mature" }] } } },
  });
  it("到期起坛：成品入背包、坛消、酿酒技 +2（上限 100）", () => {
    const s = setupTank(baseState());
    expect(probeCellarUp(s, { tankId: "tk1" }).pass).toBe(true);
    const out = settleCellarUp(s, { tankId: "tk1" });
    expect(out.changes.inv.map((i) => i.name)).toEqual(["溪边青稞米酒"]);
    expect(out.changes.companionState.suTang.brewing).toBe(2);
    expect(cellarOf(out.changes.varTree(baseState().varTree)).tanks).toHaveLength(0);
  });
  it("错期 1-2 天降质一档；3 天变味酸败酒", () => {
    // 青稞烧刀子蓝品，due 10，day 11 → 降绿
    const s = setupTank(baseState({ time: 11 * 24, companionState: { suTang: { unlocked: false } } }), "dist_qk_da", 10);
    const out = settleCellarUp(s, { tankId: "tk1" });
    expect(out.changes.inv[0].name).toBe("青稞烧刀子");
    expect(out.changes.inv[0].quality).toBe("绿");
    // 3 天逾期 → tick 已转 spoiled；直接 spoiled 坛起坛被拒
    const s3 = setupTank(baseState({ time: 13 * 24, companionState: { suTang: { unlocked: false } } }), "dist_qk_da", 10);
    expect(s3.varTree.世界.酒窖.tanks[0].state).toBe("mature");
    const ticked = cellarBrewingRule.run(s3);
    const vt = ticked.changes.varTree(s3.varTree);
    expect(cellarOf(vt).tanks[0].state).toBe("spoiled");
    expect(probeCellarUp({ ...s3, varTree: vt }, { tankId: "tk1" }).pass).toBe(false);
  });
  it("未到期起坛拒绝零状态", () => {
    const s = setupTank(baseState({ time: 9 * 24 }), "brew_qk_tian", 10);
    expect(probeCellarUp(s, { tankId: "tk1" }).pass).toBe(false);
    const out = settleCellarUp(s, { tankId: "tk1" });
    expect(out.changes.inv).toBeUndefined();
  });
});

describe("跨日世界规则与苏唐看坛", () => {
  const tankAt = (due, state = "brewing") => ({ id: "tk1", recipeId: "brew_qk_tian", downDay: 8, dueDay: due, state });
  it("到期转熟（无人看坛不代起坛）", () => {
    const s = baseState({ time: 10 * 24, companionState: { suTang: { unlocked: false } }, varTree: { 世界: { 酒窖: { tanks: [tankAt(10)] } } } });
    const out = cellarBrewingRule.run(s);
    const vt = out.changes.varTree(s.varTree);
    expect(cellarOf(vt).tanks[0].state).toBe("mature");
    expect(out.changes.inv).toBeUndefined();
  });
  it("苏唐在队：到期当日自动起酒入背包+酿酒技 +2", () => {
    const s = baseState({ time: 10 * 24, varTree: { 世界: { 酒窖: { tanks: [tankAt(10)] } } } });
    const out = cellarBrewingRule.run(s);
    expect(out.changes.inv.map((i) => i.name)).toEqual(["溪边青稞米酒"]);
    expect(out.changes.companionState.suTang.brewing).toBe(2);
    const vt = out.changes.varTree(s.varTree);
    expect(cellarOf(vt).tanks).toHaveLength(0);
    expect((out.logs || []).length).toBeGreaterThan(0);
  });
  it("苏唐不看坛：逾期降质不变味直至 3 天酸败", () => {
    const mk = (day) => baseState({ time: day * 24, companionState: { suTang: { unlocked: false } }, varTree: { 世界: { 酒窖: { tanks: [tankAt(10, "mature")] } } } });
    expect(cellarOf(cellarBrewingRule.run(mk(12))?.changes?.varTree?.(mk(12).varTree) ?? mk(12).varTree).tanks[0]?.state ?? "mature").toBe("mature");
    const s13 = mk(13);
    const vt = cellarBrewingRule.run(s13).changes.varTree(s13.varTree);
    expect(cellarOf(vt).tanks[0].state).toBe("spoiled");
  });
  it("无酒窖旧档不崩、无变化返回 null", () => {
    expect(cellarBrewingRule.run(baseState())).toBeNull();
    expect(tickCellar(baseState({ varTree: {} }))).toBeNull();
  });
  it("规则 deps 是函数且含天数", () => {
    expect(typeof cellarBrewingRule.deps).toBe("function");
    expect(cellarBrewingRule.deps(baseState())[0]).toBe(10);
  });
});

describe("既有通道消费（不另开通道）", () => {
  it("战前餐/出战道具槽：18 成品酒全部命中 support 战耗通道", () => {
    for (const r of CELLAR_RECIPES) {
      const item = { ...CATALOG[r.result] };
      expect(battleItemKind(item), r.result).toBe("support");
    }
    const inv = CELLAR_RECIPES.map((r) => ({ name: r.result, ...CATALOG[r.result] }));
    const listed = listBattleItems(inv, []);
    expect(listed.length).toBeGreaterThan(0);
  });
  it("搭餐/三菜一酒认酒：tags 命中 酒/米酒（COOK-7B/COOK-8 按 tag 消费）", () => {
    const wine = CATALOG["糯米甜酒"];
    expect(wine.tags).toContain("酒");
    expect(wine.tags).toContain("米酒");
  });
});
