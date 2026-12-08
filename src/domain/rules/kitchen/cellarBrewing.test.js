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
    expect(CELLAR_RECIPES).toHaveLength(20);
    expect(new Set(CELLAR_RECIPES.map((r) => r.id)).size).toBe(20);
    for (const r of CELLAR_RECIPES) {
      expect(CATALOG[r.result], r.result).toBeTruthy();
      expect(CATALOG[r.base], r.base).toBeTruthy();
      expect(CATALOG[r.qu], r.qu).toBeTruthy();
    }
    expect(CATALOG[DISTILLER_ITEM]).toBeTruthy();
    expect(CATALOG["酸败酒"]).toBeTruthy();
    // Review 锁：成品酒全挂 noRandomDrop，不进路拾补名池
    for (const r of CELLAR_RECIPES) expect(CATALOG[r.result].noRandomDrop, r.result).toBe(true);
    expect(CATALOG["酸败酒"].noRandomDrop).toBe(true);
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
  it("内层口径：鱼定村·灶房（innerRoomName）放行，别据点同房名拒绝", () => {
    const inner = withInv(baseState({ room: { name: "鱼定村" }, innerRoomName: "灶房" }), ["蜀南大米", "甜酒曲"]);
    expect(probeCellarDown(inner, rice).pass).toBe(true);
    const other = withInv(baseState({ room: { name: "天都镇" }, innerRoomName: "灶房" }), ["蜀南大米", "甜酒曲"]);
    expect(probeCellarDown(other, rice).pass).toBe(false);
    expect(settleCellarDown(other, rice).changes.inv).toBeUndefined();
  });
  it("非溪边小屋灶房的厨房（山间别墅一楼客厅）拒绝零状态", () => {
    const s = withInv(baseState({ room: { name: "一楼客厅" } }), ["蜀南大米", "甜酒曲"]);
    expect(probeCellarDown(s, rice).pass).toBe(false);
    expect(settleCellarDown(s, rice).changes.inv).toBeUndefined();
  });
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
    expect((typeof out.changes.inv === "function" ? out.changes.inv([]) : out.changes.inv).map((i) => i.name)).toEqual(["溪边青稞米酒"]);
    const cs = typeof out.changes.companionState === "function" ? out.changes.companionState(s.companionState) : out.changes.companionState;
    expect(cs.suTang.brewing).toBe(2);
    expect(cellarOf(out.changes.varTree(baseState().varTree)).tanks).toHaveLength(0);
  });
  it("错期 1-2 天降质一档；3 天变味酸败酒", () => {
    // 青稞烧刀子蓝品，due 10，day 11 → 降绿
    const s = setupTank(baseState({ time: 11 * 24, companionState: { suTang: { unlocked: false } } }), "dist_qk_da", 10);
    const out = settleCellarUp(s, { tankId: "tk1" });
    const inv2 = typeof out.changes.inv === "function" ? out.changes.inv([]) : out.changes.inv;
    expect(inv2[0].name).toBe("青稞烧刀子");
    expect(inv2[0].quality).toBe("绿");
    expect(inv2[0].tags).toContain("酒"); // 降质产物仍带名录 tags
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
    expect((typeof out.changes.inv === "function" ? out.changes.inv([]) : out.changes.inv).map((i) => i.name)).toEqual(["溪边青稞米酒"]);
    const cs = typeof out.changes.companionState === "function" ? out.changes.companionState(s.companionState) : out.changes.companionState;
    expect(cs.suTang.brewing).toBe(2);
    const vt = out.changes.varTree(s.varTree);
    expect(cellarOf(vt).tanks).toHaveLength(0);
    expect((out.logs || []).length).toBeGreaterThan(0);
  });
  it("苏唐在队跨 3 日跳天：到期后任意一天跨日都自动起酒，绝不酸败", () => {
    const s = baseState({ time: 13 * 24, varTree: { 世界: { 酒窖: { tanks: [{ id: "tk1", recipeId: "brew_qk_tian", downDay: 8, dueDay: 10, state: "brewing" }] } } } });
    const out = cellarBrewingRule.run(s);
    expect(out).toBeTruthy();
    const inv = typeof out.changes.inv === "function" ? out.changes.inv([]) : out.changes.inv;
    expect(inv.map((i) => i.name)).toEqual(["溪边青稞米酒"]);
    const vt = out.changes.varTree(s.varTree);
    expect(cellarOf(vt).tanks).toHaveLength(0);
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
  it("起坛实际产出物带名录 tags：命中 support 战耗通道", () => {
    const s = {
      ...baseState(),
      varTree: { 世界: { 酒窖: { tanks: [{ id: "tk1", recipeId: "dist_dm_mai", downDay: 4, dueDay: 10, state: "mature" }] } } },
    };
    const out = settleCellarUp(s, { tankId: "tk1" });
    const item = (typeof out.changes.inv === "function" ? out.changes.inv([]) : out.changes.inv)[0];
    expect(item.name).toBe("固本药酒");
    expect(item.tags).toContain("酒");
    expect(item.tags).toContain("药酒");
    expect(battleItemKind(item)).toBe("support");
  });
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

// ── 派发链回归（必修 1）：ACTION_KINDS 封闭集/HARD_ACTION_RE/slotOptions/stepEffect 全链真达 ──
import { ACTION_KINDS, HARD_ACTION_RE, slotOptions, KIND_COMMAND, SLOT_SPECS } from "../intent/actionKinds.js";
import { stepEffect } from "../../../features/intent/logic.js";
import { NONE } from "../intent/actionKinds.js";

describe("派发链：下坛/起坛可执行", () => {
  it("ACTION_KINDS 封闭集含下坛/起坛且命令注册、槽位规格齐", () => {
    expect(ACTION_KINDS.BREW_DOWN).toBe("下坛酿酒");
    expect(ACTION_KINDS.BREW_UP).toBe("起坛取酒");
    expect(KIND_COMMAND[ACTION_KINDS.BREW_DOWN]).toBe("cellarBrewDown");
    expect(KIND_COMMAND[ACTION_KINDS.BREW_UP]).toBe("cellarBrewUp");
    expect(SLOT_SPECS[ACTION_KINDS.BREW_DOWN]).toEqual(["item"]);
    expect(SLOT_SPECS[ACTION_KINDS.BREW_UP]).toEqual(["item"]);
  });
  it("HARD_ACTION_RE 命中「下坛酿青稞米酒」「起坛」", () => {
    expect(HARD_ACTION_RE.test("下坛酿一坛青稞米酒")).toBe(true);
    expect(HARD_ACTION_RE.test("起坛取酒")).toBe(true);
    expect(HARD_ACTION_RE.test("封坛入窖")).toBe(true);
  });
  it("slotOptions：下坛候选只列真酿得了的配方；起坛候选只列到期坛", () => {
    const s = withInv(baseState(), ["蜀南大米", "甜酒曲"]);
    const down = slotOptions(s, ACTION_KINDS.BREW_DOWN, "item");
    expect(down).toContain("糯米甜酒");
    expect(down).not.toContain("青稞烧刀子"); // 无蒸馏器无大曲
    expect(down[down.length - 1]).toBe(NONE);
    const s2 = { ...s, varTree: { 世界: { 酒窖: { tanks: [{ id: "tk1", recipeId: "brew_qk_tian", downDay: 8, dueDay: 10, state: "mature" }] } } } };
    const up = slotOptions(s2, ACTION_KINDS.BREW_UP, "item");
    expect(up).toContain("溪边青稞米酒");
  });
  it("stepEffect 下坛真达：坛入账、料扣、零状态拒绝走 err", () => {
    const s = withInv(baseState(), ["蜀南大米", "甜酒曲"]);
    const out = stepEffect(s, { kind: ACTION_KINDS.BREW_DOWN, item: "糯米甜酒" });
    expect(out.changes).toBeTruthy();
    const vt = out.changes.varTree(s.varTree);
    expect(cellarOf(vt).tanks).toHaveLength(1);
    expect(out.changes.inv.map((i) => i.name)).toEqual([]);
    // 不在灶房：err 零状态
    const bad = stepEffect({ ...s, room: { name: "客房" } }, { kind: ACTION_KINDS.BREW_DOWN, item: "糯米甜酒" });
    expect(bad.logs[0].t).toBe("err");
    expect(bad.changes).toBeUndefined();
  });
  it("stepEffect 判官链兜底：item 为「无」时按原话扫描配方/坛名", () => {
    const s = withInv(baseState(), ["蜀南大米", "甜酒曲"]);
    const out = stepEffect(s, { kind: ACTION_KINDS.BREW_DOWN, item: "无", text: "下坛酿糯米甜酒" });
    expect(cellarOf(out.changes.varTree(s.varTree)).tanks).toHaveLength(1);
    const s2 = baseState({ varTree: { 世界: { 酒窖: { tanks: [{ id: "tk1", recipeId: "brew_dm_tian", downDay: 8, dueDay: 10, state: "mature" }] } } } });
    const out2 = stepEffect(s2, { kind: ACTION_KINDS.BREW_UP, item: "无", text: "起坛取糯米甜酒" });
    const inv = typeof out2.changes.inv === "function" ? out2.changes.inv([]) : out2.changes.inv;
    expect(inv[0].name).toBe("糯米甜酒");
  });
  it("兜底扫描：排除项不计入——「不要X，要Y」按肯定项 Y 结算；纯排除零状态（Review 修：排除名当命中会错账）", () => {
    const s = withInv(baseState(), ["蜀南大米", "甜酒曲", "鱼定村青稞", "麦曲"]);
    // 肯定项明确：酿青稞黄酒（基底青稞+麦曲在包），排除的糯米甜酒绝不沾
    const out = stepEffect(s, { kind: ACTION_KINDS.BREW_DOWN, item: "无", text: "不要糯米甜酒，我要下坛酿青稞黄酒" });
    expect(out.changes).toBeTruthy();
    const vt = typeof out.changes.varTree === "function" ? out.changes.varTree(s.varTree) : out.changes.varTree;
    expect(cellarOf(vt).tanks[0]?.recipeId).toBe("brew_qk_mai");
    // 纯排除无肯定项：唯一提到的名被排除 → 拒绝零状态
    const neg = stepEffect(s, { kind: ACTION_KINDS.BREW_DOWN, item: "无", text: "我才不要糯米甜酒" });
    expect(neg.changes).toBeUndefined();
    expect(neg.logs[0].t).toBe("err");
    // 多名无否定仍歧义拒绝（兜底唯一性口径不破）
    const multi = stepEffect(s, { kind: ACTION_KINDS.BREW_DOWN, item: "无", text: "糯米甜酒和青稞黄酒都给我酿上" });
    expect(multi.changes).toBeUndefined();
    expect(multi.logs[0].t).toBe("err");
  });
  it("stepEffect 起坛真达：产物入背包带 tags、坛消", () => {
    const s = baseState({ varTree: { 世界: { 酒窖: { tanks: [{ id: "tk1", recipeId: "brew_dm_tian", downDay: 8, dueDay: 10, state: "mature" }] } } } });
    const out = stepEffect(s, { kind: ACTION_KINDS.BREW_UP, item: "糯米甜酒" });
    const inv = typeof out.changes.inv === "function" ? out.changes.inv([]) : out.changes.inv;
    expect(inv[0].name).toBe("糯米甜酒");
    expect(inv[0].tags).toContain("米酒");
    expect(cellarOf(out.changes.varTree(s.varTree)).tanks).toHaveLength(0);
    // 无此坛：err 零状态
    const bad = stepEffect(s, { kind: ACTION_KINDS.BREW_UP, item: "青稞烧刀子" });
    expect(bad.logs[0].t).toBe("err");
  });
});
