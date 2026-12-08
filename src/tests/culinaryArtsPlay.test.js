// COOK-12 Review 回归：正常游玩路径真的学得会功法、团战透传功法修正、一键沤肥不带走受保鲜保护的料、
// 功法抬气血上限后满血进车轮战不凭空扣血
import { describe, expect, it, vi } from "vitest";
import { livelihoodAdvanceRule } from "../domain/rules/life/livelihoodAdvance.js";
import { cellarOf, countBrewed, settleCellarDown, settleCellarUp } from "../domain/rules/kitchen/cellarBrewing.js";
import { aggregateCulinaryArtCombatMods, aggregateCulinaryArtCookMods, readManuals } from "../domain/rules/kitchen/culinaryManuals.js";
import { dayOfTime } from "../domain/rules/economy/pouch.js";
import { buildEnemyUnit, buildPlayerUnit } from "../domain/rules/combat/teamUnits.js";
import { createGauntlet, autoRunGauntlet } from "../domain/rules/combat/gauntlet.js";
import { compostAllResult } from "../store/kitchenAffairsActions.js";

const apply = (state, result) => {
  const next = { ...state };
  for (const [k, v] of Object.entries(result?.changes || {})) next[k] = typeof v === "function" ? v(state[k]) : v;
  return next;
};
const dish = (seq, inner = "老孙饭馆·灶房") => ({ seq, district: "鱼定村", inner, time: seq, score: 70 });

describe("正常游玩路径学会功法（非任务获取）", () => {
  const stateWith = (dishes, varTree = {}) => ({
    questProgress: {},
    varTree: { ...varTree, 世界: { ...(varTree.世界 || {}), 灶艺: { ...(varTree.世界?.灶艺 || {}), dishes, dishSeq: dishes.length } } },
  });

  it("入灶帮厨第一席领悟灶门养火呼吸法（ART-11），并真实激活内功项加成", () => {
    const st = stateWith([dish(1)]);
    const r = livelihoodAdvanceRule.run(st);
    const vt = r.changes.varTree(st.varTree);
    expect(readManuals(vt)).toContain("ART-11");
    expect(r.logs.some((l) => l.text.includes("灶门养火呼吸法"))).toBe(true);
    expect(aggregateCulinaryArtCookMods(vt).internal).toBe(4);
  });

  it("在老孙饭馆帮厨满十席领悟鱼定快切手（ART-01）；别处灶房的席不算；再跑一次幂等不重复写", () => {
    let st = stateWith([]);
    let vt = st.varTree;
    for (let i = 1; i <= 10; i += 1) {
      st = stateWith(Array.from({ length: i }, (_, k) => dish(k + 1)), vt);
      const r = livelihoodAdvanceRule.run(st);
      if (r) vt = r.changes.varTree(st.varTree);
      if (i < 10) expect(readManuals(vt)).not.toContain("ART-01");
    }
    expect(readManuals(vt)).toEqual(expect.arrayContaining(["ART-11", "ART-01"]));
    expect(vt.世界.人生.营生.helpedAt.鱼定村).toBe(10);
    expect(livelihoodAdvanceRule.run(stateWith(Array.from({ length: 10 }, (_, k) => dish(k + 1)), vt))).toBeNull();
    const elsewhere = stateWith(Array.from({ length: 10 }, (_, k) => ({ ...dish(k + 1), district: "雅江", inner: "青衣楼·灶房" })));
    const r2 = livelihoodAdvanceRule.run(elsewhere);
    expect(readManuals(r2.changes.varTree(elsewhere.varTree))).not.toContain("ART-01");
  });

  it("酿满三坛（亲手起坛）领悟灶头小曲快酿法（ART-37），出酒天数加成随之生效", () => {
    const T = 24 * 5 + 10;
    let s = { time: T, room: { name: "鱼定村" }, innerRoomName: "灶房", char: { special: {}, hp: [90, 100] }, companionState: {}, flags: [], skills: [], questProgress: {},
      inv: Array.from({ length: 3 }, () => [{ name: "鱼定村青稞" }, { name: "甜酒曲" }]).flat(), varTree: { 世界: { 灶艺: { arts: { 内功: 60 } } } } };
    for (let i = 0; i < 3; i += 1) s = apply(s, settleCellarDown(s, { recipeId: "brew_qk_tian" }));
    const ids = cellarOf(s.varTree).tanks.map((t) => t.id);
    let lastLogs = [];
    for (const id of ids) { const r = settleCellarUp(s, { tankId: id }); lastLogs = r.logs; s = apply(s, r); }
    expect(readManuals(s.varTree)).toContain("ART-37");
    expect(lastLogs.some((l) => l.text.includes("灶头小曲快酿法"))).toBe(true);
    expect(aggregateCulinaryArtCookMods(s.varTree).brewDaysCut).toBe(1);
    expect(dayOfTime(s.time)).toBeGreaterThanOrEqual(dayOfTime(T));
  });

  it("苏唐看坛自动起酒同记一账；酸败不计；已学不重复", () => {
    expect(readManuals(countBrewed({}, 2).varTree)).toEqual([]);
    const three = countBrewed(countBrewed({}, 2).varTree, 1);
    expect(three.learnedName).toBe("灶头小曲快酿法");
    expect(countBrewed(three.varTree, 1).learnedName).toBeNull();
    expect(countBrewed({}, 0).varTree).toEqual({});
  });
});

describe("团战透传功法修正", () => {
  it("unitToSide 把 manualMods 交给结算：同一场团战学了伤害功法的一方伤害更高", async () => {
    const src = (await import("node:fs")).readFileSync("src/domain/rules/combat/teamBattleEngine.js", "utf8");
    expect(src).toMatch(/manualMods: unit\.manualMods \|\| null/);
    const char = { name: "你", hp: [300, 300], special: { 体魄: 5 }, waigong: 40, neigong: 10 };
    const move = { id: "拳", name: "拳", type: "攻击", baseDamageMultiplier: 1 };
    const run = (varTree) => {
      const player = { ...buildPlayerUnit({ playerChar: char, playerMoveset: [move], varTree }), movesetLocal: [move] };
      const foe = buildEnemyUnit({ name: "木桩", combatStats: { hp: [5000, 5000], energy: [10, 10] }, special: { 身法: 1 }, waigong: 0, neigong: 0, moveset: [{ id: "守", name: "守", type: "防御", baseDamageMultiplier: 0.9 }] }, 0);
      const g = createGauntlet({ allies: [player], enemies: [foe], carryHp: true });
      const { state } = autoRunGauntlet(g, { seed: 7, maxRounds: 3 });
      const left = [...state.enemyField, ...state.enemyQueue].find((u) => u.name === "木桩");
      return 5000 - left.hp[0];
    };
    const plain = run({});
    const strong = run({ 世界: { 灶艺: { manuals: ["ART-15", "ART-19", "ART-50"] } } }); // 伤害倍率 +0.28
    expect(aggregateCulinaryArtCombatMods({ 世界: { 灶艺: { manuals: ["ART-15", "ART-19", "ART-50"] } } }).damage).toBeCloseTo(0.28);
    expect(strong).toBeGreaterThan(plain);
  });
});

describe("一键沤肥不带走受保鲜保护的料", () => {
  it("学了寒掌锁鲜心经：同批里真馊的料才埋，延长期内的料留在包里", () => {
    const T = 24 * 10 + 8;
    const day = dayOfTime(T);
    const rotten = { id: "r", name: "狼曲冷水鱼", tags: ["食材"], freshnessDays: 1, bornDay: day - 9 };
    const guarded = { id: "g", name: "狼曲冷水鱼", tags: ["食材"], freshnessDays: 2, bornDay: day - 4 }; // 原本刚好馊，+1 天后只算不新鲜
    const state = { time: T, room: { name: "鱼定村" }, innerRoomName: "灶房", inv: [rotten, guarded], varTree: { 世界: { 灶艺: { manuals: ["ART-14"] } } } };
    const plain = compostAllResult({ ...state, varTree: {} });
    expect(apply({ ...state, varTree: {} }, plain).inv).toEqual([]); // 没学功法两件都馊
    const next = apply(state, compostAllResult(state));
    expect(next.inv.map((i) => i.id)).toEqual(["g"]);
  });
});

describe("功法抬气血上限后满血进车轮战不凭空扣血", () => {
  it("满血起手仍满血；车轮战一滴血没掉时 hp/maxHp 仍为 1", () => {
    const char = { name: "你", hp: [100, 100], special: {}, waigong: 0, neigong: 0 };
    const unit = buildPlayerUnit({ playerChar: char, varTree: { 世界: { 灶艺: { manuals: ["ART-17"] } } } });
    expect(unit.hp).toEqual([105, 105]);
    expect(unit.hp[0] / unit.hp[1]).toBe(1);
    const half = buildPlayerUnit({ playerChar: { ...char, hp: [50, 100] }, varTree: { 世界: { 灶艺: { manuals: ["ART-17"] } } } });
    expect(half.hp[0] / half.hp[1]).toBeCloseTo(0.5, 2);
    const g = createGauntlet({ allies: [unit], enemies: [], carryHp: true });
    const ally = [...g.allyField, ...g.allyQueue].find((u) => u.id === "player");
    expect(ally.hp[0] / ally.hp[1]).toBe(1);
    expect(vi.isMockFunction(Math.random)).toBe(false);
  });
});
