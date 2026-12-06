import { describe, it, expect } from "vitest";
import { getRngState, setSeed } from "../../../utils/rng.js";
import { FACTION_EDGES, isFactionNode, isOutlawNode } from "../../data/factions/factionWeb.js";
import { FACTIONS } from "../../data/map/factions.js";
import {
  CONFLICT_KIND_IDS, CONFLICT_KINDS, STANCE_REP, MEDIATE_REP, HOSTILE_REP, REPORT_STEPS,
  rollWorldConflict, conflictWaves, stanceOptions, resolveStance, settleStance, gauntletReportSkeleton,
} from "./gauntlet.js";
import { FIELD_MAX, createGauntlet } from "./gauntlet.js";

const DISTRICTS = [...new Set(FACTIONS.flatMap((f) => f.districts))];
const isFoePair = (a, b) => FACTION_EDGES.some((e) => e.kind === "foe" && ((e.from === a && e.to === b) || (e.from === b && e.to === a)));
const strong = { 智谋: 10, 身法: 10, 魅力: 10 };
const weak = { 智谋: 0, 身法: 0, 魅力: 0 };

describe("四类大世界随机冲突", () => {
  it("恰四类：夺宝混战 / 摆擂踢馆 / 势力火并 / 劫镖截杀", () => {
    expect(CONFLICT_KIND_IDS).toEqual(["treasure", "arena", "feud", "ambush"]);
    expect(CONFLICT_KIND_IDS.map((k) => CONFLICT_KINDS[k].label)).toEqual(["夺宝混战", "摆擂踢馆", "势力火并", "劫镖截杀"]);
  });

  it("同据点同种子必出同一场冲突；换种子会变", () => {
    const a = rollWorldConflict({ district: "锦官城", seed: 5 });
    expect(rollWorldConflict({ district: "锦官城", seed: 5 })).toEqual(a);
    const seen = new Set(Array.from({ length: 40 }, (_, i) => rollWorldConflict({ district: "锦官城", seed: i }).kind));
    expect(seen).toEqual(new Set(CONFLICT_KIND_IDS));
  });

  it("全据点 × 四类：双方都是关系网里真实节点、互不相同；非劫镖的双方必是 foe 边", () => {
    for (const district of DISTRICTS) {
      for (const kind of CONFLICT_KIND_IDS) {
        const c = rollWorldConflict({ district, seed: 1, kind });
        const { node: a } = c.sideA;
        const { node: b } = c.sideB;
        expect(a).not.toBe(b);
        for (const n of [a, b]) expect(isFactionNode(n) || isOutlawNode(n)).toBe(true);
        if (kind !== "ambush") expect(isFoePair(a, b), `${district}/${kind}: ${a}-${b}`).toBe(true);
        else expect(isOutlawNode(b)).toBe(true);
      }
    }
  });

  it("势力火并优先取两大势力间的仇怨边", () => {
    const c = rollWorldConflict({ district: "锦官城", seed: 1, kind: "feud" });
    expect(isFactionNode(c.sideA.node) && isFactionNode(c.sideB.node)).toBe(true);
  });

  it("摆擂踢馆的擂主是本地势力；劫镖的劫道者是暗流", () => {
    const arena = rollWorldConflict({ district: "锦官城", seed: 2, kind: "arena" });
    expect(arena.sideA.node).toBe("锦官城");
    const ambush = rollWorldConflict({ district: "锦官城", seed: 2, kind: "ambush" });
    expect(ambush.sideA.node).toBe("锦官城");
    expect(isOutlawNode(ambush.sideB.node)).toBe(true);
  });

  it("夺宝/劫镖必有彩头，彩头取自本类清单", () => {
    for (const kind of ["treasure", "ambush", "arena"]) {
      for (let s = 0; s < 10; s++) expect(CONFLICT_KINDS[kind].prizes).toContain(rollWorldConflict({ district: "鱼定村", seed: s, kind }).prize);
    }
  });

  it("参战者按波分组、人数 = perSide×waves；同冲突同侧可复现且不扰动共享 RNG", () => {
    setSeed(99);
    const before = getRngState();
    for (const kind of CONFLICT_KIND_IDS) {
      const c = rollWorldConflict({ district: "鱼定村", seed: 4, kind });
      const waves = conflictWaves(c, "B");
      expect(waves).toHaveLength(CONFLICT_KINDS[kind].waves);
      for (const w of waves) expect(w).toHaveLength(CONFLICT_KINDS[kind].perSide);
      expect(JSON.stringify(conflictWaves(c, "B"))).toBe(JSON.stringify(waves));
      const ids = waves.flat().map((n) => n.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const n of waves.flat()) {
        expect(n.combatStats.hp[0]).toBeGreaterThan(0);
        expect(n.moveset.some(Boolean)).toBe(true);
      }
    }
    expect(getRngState()).toBe(before);
  });
});

describe("A/B/C/D 四路站队", () => {
  const feud = rollWorldConflict({ district: "锦官城", seed: 1, kind: "feud" });
  const A = feud.sideA.node;
  const B = feud.sideB.node;
  const treasure = rollWorldConflict({ district: "锦官城", seed: 1, kind: "treasure" });

  it("四个选项齐备；帮甲方的声誉预演 = 对乙方记 -STANCE_REP 的涟漪", () => {
    const opts = stanceOptions(feud, {});
    expect(opts.map((o) => o.id)).toEqual(["A", "B", "C", "D"]);
    expect(opts.every((o) => o.enabled)).toBe(true);
    expect(opts[0].preview[B]).toBe(-STANCE_REP);
    expect(opts[0].preview[A]).toBe(STANCE_REP / 2);
  });

  it("对某方声誉 ≤ 仇视线时不能帮它，另一方仍可帮", () => {
    const vt = { 世界: { 势力声誉: { [A]: HOSTILE_REP } } };
    const opts = stanceOptions(feud, vt);
    expect(opts[0].enabled).toBe(false);
    expect(opts[0].reason).toContain(feud.sideA.label);
    expect(opts[1].enabled).toBe(true);
    expect(resolveStance(feud, "A", { varTree: vt }).mode).toBe("refused");
  });

  it("A：加入甲方队列、挑战乙方车轮；打赢按涟漪记声誉，打输不记", () => {
    const plan = resolveStance(feud, "A");
    expect(plan.mode).toBe("gauntlet");
    expect(plan.allyNpcs.map((n) => n.id)).toEqual(conflictWaves(feud, "A").flat().map((n) => n.id));
    expect(plan.enemyWaves.flat().map((n) => n.id)).toEqual(conflictWaves(feud, "B").flat().map((n) => n.id));
    const win = settleStance({}, plan, "win");
    expect(win.applied[B]).toBe(-STANCE_REP);
    expect(win.applied[A]).toBe(STANCE_REP / 2);
    expect(win.varTree.世界.势力声誉[B]).toBe(-STANCE_REP);
    expect(settleStance({}, plan, "lose").applied).toEqual({});
  });

  it("B 与 A 镜像", () => {
    const plan = resolveStance(feud, "B");
    expect(plan.ripplesOnWin).toEqual([{ target: A, delta: -STANCE_REP }]);
    expect(settleStance({}, plan, "win").applied[A]).toBe(-STANCE_REP);
  });

  it("C：先确定性模拟双方战况，胜方残血不回满；下场收割赢了按胜方记涟漪", () => {
    const plan = resolveStance(feud, "C");
    expect(resolveStance(feud, "C")).toEqual(plan);
    expect(plan.mode).toBe("watch");
    expect(["win", "lose", "draw"]).toContain(plan.sim.outcome);
    if (plan.sim.winner) {
      const winnerNode = plan.sim.winner === "A" ? A : B;
      const full = conflictWaves(feud, plan.sim.winner).flat();
      const survivors = plan.reap.enemyWaves[0];
      expect(survivors.length).toBeGreaterThan(0);
      expect(survivors.length).toBeLessThanOrEqual(full.length);
      expect(survivors.some((n) => n.combatStats.hp[0] < n.combatStats.hp[1])).toBe(true);
      expect(settleStance({}, plan, "win").applied[winnerNode]).toBe(-STANCE_REP);
      expect(settleStance({}, plan, "lose").applied).toEqual({});
    }
  });

  it("C 只看不打：模拟不改变玩家共享 RNG", () => {
    setSeed(31);
    const before = getRngState();
    resolveStance(feud, "C");
    expect(getRngState()).toBe(before);
  });

  it("D 摸宝：眼力（智谋）与身法双检都过才得手，失手遭双边围攻", () => {
    const plans = Array.from({ length: 30 }, (_, s) => resolveStance(rollWorldConflict({ district: "锦官城", seed: s, kind: "treasure" }), "D", { attrs: strong, intent: "loot" }));
    for (const p of plans) {
      expect(p.checks.map((c) => c.stat)).toEqual(["智谋", "身法"]);
      expect(p.mode).toBe(p.checks.every((c) => c.success) ? "loot" : "gauntlet");
    }
    expect(plans.filter((p) => p.mode === "loot").length).toBeGreaterThan(15);
    const bad = resolveStance(treasure, "D", { attrs: weak, intent: "loot" });
    expect(bad.mode).toBe("gauntlet");
    expect(bad.allyNpcs).toEqual([]);
    const ids = bad.enemyWaves.flat().map((n) => n.id);
    for (const n of [...conflictWaves(treasure, "A").flat(), ...conflictWaves(treasure, "B").flat()]) expect(ids).toContain(n.id);
    expect(settleStance({}, bad, "win").applied).toEqual({});
  });

  it("双边围攻也守 2v2：围攻者入车轮队列，场上不超过 2 人", () => {
    const bad = resolveStance(treasure, "D", { attrs: weak, intent: "loot" });
    const g = createGauntlet({ allies: [], waves: bad.enemyWaves.map((w) => w.map((n) => ({ id: n.id, alive: true, hp: [...n.combatStats.hp], energy: [10, 10] }))) });
    expect(g.enemyField.length).toBeLessThanOrEqual(FIELD_MAX);
  });

  it("D 劝和：高魅力喝止，双方声誉各涨；威望抬检定，低魅力被顶回不记账", () => {
    const ok = resolveStance(feud, "D", { attrs: strong, intent: "mediate" });
    expect(ok.mode).toBe("mediate");
    const r = settleStance({}, ok);
    expect(r.varTree.世界.势力声誉[A]).toBeGreaterThan(0);
    expect(r.varTree.世界.势力声誉[B]).toBeGreaterThan(0);
    expect(ok.ripples).toEqual([{ target: A, delta: MEDIATE_REP }, { target: B, delta: MEDIATE_REP }]);
    const no = resolveStance(feud, "D", { attrs: weak, intent: "mediate" });
    expect(no.mode).toBe("rebuffed");
    expect(settleStance({}, no, "win").applied).toEqual({});
    const prestige = resolveStance(feud, "D", { attrs: { 魅力: 5 }, intent: "mediate", varTree: { 世界: { 威望: 100 } } });
    const plain = resolveStance(feud, "D", { attrs: { 魅力: 5 }, intent: "mediate" });
    expect(prestige.checks[0].chance).toBeGreaterThan(plain.checks[0].chance);
  });

  it("站队对暗流目标也走关系网：帮势力打暗流，暗流不占声誉槽、只连带势力", () => {
    const t = rollWorldConflict({ district: "鱼定村", seed: 1, kind: "treasure" });
    const outlawKey = isOutlawNode(t.sideA.node) ? "A" : "B";
    const plan = resolveStance(t, outlawKey === "A" ? "B" : "A");
    const r = settleStance({}, plan, "win");
    expect(r.varTree?.世界?.势力声誉?.[sideNode(t, outlawKey)]).toBeUndefined();
  });

  it("未知站队直接拒绝", () => {
    expect(() => resolveStance(feud, "E")).toThrow(RangeError);
  });

  it("结算是纯函数：不改入参 varTree", () => {
    const vt = Object.freeze({ 世界: Object.freeze({ 势力声誉: Object.freeze({}) }) });
    expect(() => settleStance(vt, resolveStance(feud, "A"), "win")).not.toThrow();
  });
});

const sideNode = (c, key) => (key === "A" ? c.sideA.node : c.sideB.node);

describe("BATTLE-2 六步铁序", () => {
  const c = rollWorldConflict({ district: "锦官城", seed: 1, kind: "arena" });
  it("固定顺序：开战抬头 → 回合 → 收势 → 战果 → 系统结算账 → 事后余波", () => {
    expect(REPORT_STEPS).toEqual(["opening", "rounds", "finish", "result", "settlement", "aftermath"]);
    const state = { waveIndex: 2, round: 9, outcome: "win" };
    const report = gauntletReportSkeleton({
      conflict: c, plan: { mode: "gauntlet" }, state,
      roundLines: ["第1回合", "第2回合"], resultLine: "【战果】你胜", settlementLines: ["声誉+5"], aftermath: ["围观者散去"],
    });
    expect(report.map((r) => r.step)).toEqual(REPORT_STEPS);
    expect(report[0].lines[0]).toContain(c.label);
    expect(report[1].lines).toEqual(["第1回合", "第2回合"]);
    expect(report[2].lines[0]).toContain("3波");
    expect(report[3].lines).toEqual(["【战果】你胜"]);
    expect(report[4].lines).toEqual(["声誉+5"]);
    expect(report[5].lines).toEqual(["围观者散去"]);
  });

  it("没下场（摸宝/劝和）也保六段，空段留空不挪位", () => {
    const report = gauntletReportSkeleton({ conflict: c, plan: { mode: "mediate" } });
    expect(report.map((r) => r.step)).toEqual(REPORT_STEPS);
    expect(report[1].lines).toEqual([]);
    expect(report[2].lines[0]).toContain("喝止");
  });

  it("骨架零年龄字样", () => {
    const text = JSON.stringify(gauntletReportSkeleton({ conflict: c, plan: { mode: "loot" } })) + JSON.stringify(CONFLICT_KINDS);
    expect(text).not.toMatch(/年纪|岁(?!月)|年少|年幼|幼年|幼时|年轻|年迈|老迈|少年|童年|中年|晚年|年长|年过|年龄/);
  });
});

describe("Review 回归：C 模拟场上人数对等", () => {
  it("摆擂（每波 1 人）观战模拟逐回合都是 1 对 1，不让甲方 2 打 1", async () => {
    const { autoRunGauntlet, createGauntlet: cg } = await import("./gauntlet.js");
    const { buildEnemyUnit } = await import("./teamUnits.js");
    const c = rollWorldConflict({ district: "锦官城", seed: 2, kind: "arena" });
    const units = (side, npcs) => npcs.map((n, i) => ({ ...buildEnemyUnit(n, i), side }));
    const g = cg({ allies: units("ally", conflictWaves(c, "A").flat()), waves: conflictWaves(c, "B").map((w) => units("enemy", w)), fieldMax: Math.min(FIELD_MAX, c.perSide) });
    const { log } = autoRunGauntlet(g, { seed: 1 });
    for (const r of log) expect(r.ally).toHaveLength(1);
    expect(resolveStance(c, "C").sim.rounds).toBeGreaterThan(0);
  });
});

describe("Review 回归：劝和两边涟漪合并后再夹取", () => {
  const feud = rollWorldConflict({ district: "锦官城", seed: 1, kind: "feud" });
  const A = feud.sideA.node;
  const B = feud.sideB.node;
  it("甲方声誉已满时劝和成功不会反降", () => {
    const plan = { mode: "mediate", ripples: [{ target: A, delta: MEDIATE_REP }, { target: B, delta: MEDIATE_REP }] };
    const r = settleStance({ 世界: { 势力声誉: { [A]: 100 } } }, plan);
    expect(r.varTree.世界.势力声誉[A]).toBe(100);
    expect(r.varTree.世界.势力声誉[B]).toBeGreaterThan(0);
  });
  it("单条涟漪与 applyFactionRipple 结果一致", async () => {
    const { applyFactionRipple } = await import("../../data/factions/factionWeb.js");
    const vt = { 世界: { 势力声誉: { [A]: 95, [B]: -98 }, 威望: 3 } };
    const plan = resolveStance(feud, "A");
    expect(settleStance(vt, plan, "win")).toEqual(applyFactionRipple(vt, B, -STANCE_REP));
  });
});

describe("Review 回归：无彩头的冲突摸不到宝", () => {
  it("势力火并没有彩头，摸宝不检定、不得手，战报不写得手", () => {
    const feud = rollWorldConflict({ district: "锦官城", seed: 1, kind: "feud" });
    expect(feud.prize).toBeNull();
    const plan = resolveStance(feud, "D", { attrs: strong, intent: "loot" });
    expect(plan.mode).toBe("nothing");
    expect(plan.prize).toBeUndefined();
    const finish = gauntletReportSkeleton({ conflict: feud, plan })[2].lines[0];
    expect(finish).not.toContain("得手");
    expect(settleStance({}, plan, "win").applied).toEqual({});
  });
});
