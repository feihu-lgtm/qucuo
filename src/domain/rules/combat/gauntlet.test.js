import { describe, it, expect } from "vitest";
import { getRngState, setSeed } from "../../../utils/rng.js";
import { runTeamTurn, decideUnitMove, decideUnitTarget, checkBattleOver } from "./teamBattleEngine.js";
import { buildEnemyUnit } from "./teamUnits.js";
import {
  FIELD_MAX, GAUNTLET_PHASE, refillField, createGauntlet, stepGauntlet, appendMoveHistory,
  breatherHeal, nextWave, addLoot, sideVitality, autoRunGauntlet, survivorsOf,
} from "./gauntlet.js";
import { conflictWaves, PLAYER_UNIT_ID, refillAllyField, rollWorldConflict } from "./gauntlet.js";

const unit = (id, side, hp = [100, 100]) => ({ id, name: id, side, alive: hp[0] > 0, hp: [...hp], energy: [10, 10] });
const down = (u) => ({ ...u, alive: false, hp: [0, u.hp[1]] });

const conflict = rollWorldConflict({ district: "锦官城", seed: 11, kind: "feud" });
const npcsA = conflictWaves(conflict, "A").flat();
const npcsB = conflictWaves(conflict, "B").flat();
const toUnits = (side, npcs) => npcs.map((n, i) => ({ ...buildEnemyUnit(n, i), side }));

function autoIntents(ally, enemy) {
  const intents = {};
  for (const [actors, foes] of [[ally, enemy], [enemy, ally]]) {
    for (const u of actors.filter((x) => x.alive)) {
      const move = decideUnitMove(u, { npcHistory: u.history, npcEnergy: u.energy[0], forbidDefense: u.defenseBroken });
      if (move) intents[u.id] = { move, targetId: decideUnitTarget(foes.filter((x) => x.alive)) };
    }
  }
  return intents;
}

describe("refillField 原位替补", () => {
  it("倒下的人原位由队列头补上，队列顺序不乱", () => {
    const field = [down(unit("a1", "ally")), unit("a2", "ally")];
    const r = refillField(field, [unit("a3", "ally"), unit("a4", "ally")]);
    expect(r.field.map((u) => u.id)).toEqual(["a3", "a2"]);
    expect(r.queue.map((u) => u.id)).toEqual(["a4"]);
    expect(r.fallen.map((u) => u.id)).toEqual(["a1"]);
    expect(r.entered).toEqual(["a3"]);
  });

  it("两人同回合倒下按场上位次依次补；队列空了倒下者留场（不凭空补人）", () => {
    const r = refillField([down(unit("x", "e")), down(unit("y", "e"))], [unit("z", "e")]);
    expect(r.field.map((u) => u.id)).toEqual(["z", "y"]);
    expect(r.field[1].alive).toBe(false);
    expect(r.queue).toEqual([]);
  });

  it("没人倒下、队列为空时场上单位原样返回（旧 2v2 零差异）", () => {
    const field = [unit("p", "ally"), unit("q", "ally")];
    const r = refillField(field, []);
    expect(r.field[0]).toBe(field[0]);
    expect(r.field[1]).toBe(field[1]);
    expect(r.entered).toEqual([]);
  });

  it("场上永远不超过 FIELD_MAX 名存活者", () => {
    const r = refillField([unit("a", "e")], [unit("b", "e"), unit("c", "e"), unit("d", "e")]);
    expect(r.field.filter((u) => u.alive)).toHaveLength(FIELD_MAX);
    expect(r.queue.map((u) => u.id)).toEqual(["c", "d"]);
  });
});

describe("createGauntlet 布阵", () => {
  it("每方上 2 人其余排队；分波时只上第一波", () => {
    const g = createGauntlet({
      allies: ["a1", "a2", "a3"].map((id) => unit(id, "ally")),
      waves: [["b1", "b2", "b3"].map((id) => unit(id, "enemy")), [unit("c1", "enemy")]],
    });
    expect(g.allyField.map((u) => u.id)).toEqual(["a1", "a2"]);
    expect(g.allyQueue.map((u) => u.id)).toEqual(["a3"]);
    expect(g.enemyField.map((u) => u.id)).toEqual(["b1", "b2"]);
    expect(g.enemyQueue.map((u) => u.id)).toEqual(["b3"]);
    expect(g.waves).toHaveLength(1);
    expect(g.waveIndex).toBe(0);
    expect(g.carryHp).toBe(true);
    expect(g.phase).toBe(GAUNTLET_PHASE.FIGHT);
  });
});

describe("同 RNG 逐字节对照：旧单场 2v2 结算不变", () => {
  it("队列为空时 stepGauntlet 与 runTeamTurn+招式历史 每回合单位、战报、RNG 状态逐字节一致", () => {
    const ally0 = toUnits("ally", npcsA.slice(0, 2));
    const enemy0 = toUnits("enemy", npcsB.slice(0, 2));
    for (const seed of [1, 42, 20261207]) {
      setSeed(seed);
      const legacy = [];
      let ally = ally0;
      let enemy = enemy0;
      for (let r = 0; r < 30 && !checkBattleOver(ally, enemy); r++) {
        const intents = autoIntents(ally, enemy);
        const { updatedAlly, updatedEnemy, turnLog } = runTeamTurn(ally, enemy, intents);
        ally = appendMoveHistory(updatedAlly, intents);
        enemy = appendMoveHistory(updatedEnemy, intents);
        legacy.push(JSON.stringify({ ally, enemy, turnLog, rng: getRngState() }));
      }
      setSeed(seed);
      const viaGauntlet = [];
      let g = createGauntlet({ allies: ally0, enemies: enemy0 });
      while (g.phase === GAUNTLET_PHASE.FIGHT && viaGauntlet.length < 30) {
        const intents = autoIntents(g.allyField, g.enemyField);
        const step = stepGauntlet(g, intents);
        g = step.state;
        viaGauntlet.push(JSON.stringify({ ally: g.allyField, enemy: g.enemyField, turnLog: step.turnLog, rng: getRngState() }));
      }
      expect(viaGauntlet.length).toBeGreaterThan(0);
      expect(viaGauntlet).toEqual(legacy);
      expect(g.outcome ?? null).toBe(checkBattleOver(ally, enemy) ?? null);
    }
  });

  it("autoRunGauntlet 跑完恢复共享 RNG，不改变玩家后续随机序列", () => {
    setSeed(777);
    const before = getRngState();
    autoRunGauntlet(createGauntlet({ allies: toUnits("ally", npcsA), enemies: toUnits("enemy", npcsB) }), { seed: 5 });
    expect(getRngState()).toBe(before);
  });
});

describe("stepGauntlet 车轮换人与胜负", () => {
  it("同种子同输入整场逐字节可复现", () => {
    const run = () => autoRunGauntlet(createGauntlet({ allies: toUnits("ally", npcsA), enemies: toUnits("enemy", npcsB) }), { seed: 9 });
    expect(JSON.stringify(run())).toBe(JSON.stringify(run()));
  });

  it("3v3 车轮：每回合场上存活均 ≤2，替补者原位进场，最终一方全倒", () => {
    let g = createGauntlet({ allies: toUnits("ally", npcsA), enemies: toUnits("enemy", npcsB) });
    setSeed(3);
    const entered = [];
    for (let r = 0; r < 60 && g.phase === GAUNTLET_PHASE.FIGHT; r++) {
      const step = stepGauntlet(g, autoIntents(g.allyField, g.enemyField));
      g = step.state;
      entered.push(...step.entered);
      expect(g.allyField.filter((u) => u.alive).length).toBeLessThanOrEqual(FIELD_MAX);
      expect(g.enemyField.filter((u) => u.alive).length).toBeLessThanOrEqual(FIELD_MAX);
    }
    expect(["win", "lose", "draw"]).toContain(g.outcome);
    expect(entered.length).toBeGreaterThan(0);
    for (const id of entered) expect([npcsA[2].id, npcsB[2].id]).toContain(id);
    const loser = g.outcome === "win" ? "enemy" : "ally";
    expect(survivorsOf(g, loser)).toEqual([]);
  });

  it("残血继承：替补进场后场上老将的气血沿用上回合剩余，不回满", () => {
    const g0 = createGauntlet({ allies: [unit("a1", "ally", [30, 100]), unit("a2", "ally")], enemies: [down(unit("e1", "enemy")), unit("e2", "enemy")].slice(0) });
    const g = { ...g0, enemyQueue: [unit("e3", "enemy")] };
    const step = stepGauntlet(g, {});
    expect(step.state.allyField[0].hp).toEqual([30, 100]);
    expect(step.state.enemyField.map((u) => u.id)).toEqual(["e3", "e2"]);
    expect(step.state.fallen.map((u) => u.id)).toEqual(["e1"]);
  });

  it("两边同回合全倒判平；只有一方全倒且无后续波次判胜/负", () => {
    const both = createGauntlet({ allies: [down(unit("a", "ally"))], enemies: [down(unit("e", "enemy"))] });
    expect(stepGauntlet(both, {}).state.outcome).toBe("draw");
    const win = createGauntlet({ allies: [unit("a", "ally")], enemies: [down(unit("e", "enemy"))] });
    expect(stepGauntlet(win, {}).state.outcome).toBe("win");
    const lose = createGauntlet({ allies: [down(unit("a", "ally"))], enemies: [unit("e", "enemy")] });
    expect(stepGauntlet(lose, {}).state.outcome).toBe("lose");
  });

  it("已结束的车轮战再推不动（不重复结算）", () => {
    const over = { ...createGauntlet({ allies: [unit("a", "ally")], enemies: [unit("e", "enemy")] }), phase: GAUNTLET_PHASE.OVER, outcome: "win" };
    const step = stepGauntlet(over, {});
    expect(step.state).toBe(over);
    expect(step.turnLog).toEqual([]);
  });
});

describe("分波：喘息段、跨波继承与突围", () => {
  const waved = () => createGauntlet({
    allies: [unit("p", "ally", [40, 100]), unit("q", "ally", [70, 80])],
    waves: [[down(unit("w1", "enemy"))], [unit("w2a", "enemy"), unit("w2b", "enemy"), unit("w2c", "enemy")]],
  });

  it("一波打光进喘息段而非直接判胜", () => {
    const s = stepGauntlet(waved(), {}).state;
    expect(s.phase).toBe(GAUNTLET_PHASE.BREATHER);
    expect(s.outcome).toBeNull();
  });

  it("喘息段用药：回血不过上限、记入 usedItems，下一波继承气血与已用物", () => {
    let s = stepGauntlet(waved(), {}).state;
    s = breatherHeal(s, "p", 25, "金疮药");
    s = breatherHeal(s, "q", 50, "干粮");
    expect(s.allyField.find((u) => u.id === "p").hp).toEqual([65, 100]);
    expect(s.allyField.find((u) => u.id === "q").hp).toEqual([80, 80]);
    s = nextWave(s, "press");
    expect(s.phase).toBe(GAUNTLET_PHASE.FIGHT);
    expect(s.waveIndex).toBe(1);
    expect(s.allyField.map((u) => u.hp)).toEqual([[65, 100], [80, 80]]);
    expect(s.usedItems).toEqual(["金疮药", "干粮"]);
    expect(s.enemyField.map((u) => u.id)).toEqual(["w2a", "w2b"]);
    expect(s.enemyQueue.map((u) => u.id)).toEqual(["w2c"]);
    expect(s.fallen.map((u) => u.id)).toContain("w1");
  });

  it("非喘息段或对象不存在时用药无效", () => {
    const g = waved();
    expect(breatherHeal(g, "p", 20, "金疮药")).toBe(g);
    const s = stepGauntlet(g, {}).state;
    expect(breatherHeal(s, "nobody", 20, "金疮药")).toBe(s);
  });

  it("carryHp=false 时进下一波气血内力回满", () => {
    const g = { ...waved(), carryHp: false };
    const s = nextWave(stepGauntlet(g, {}).state, "press");
    expect(s.allyField.map((u) => u.hp)).toEqual([[100, 100], [80, 80]]);
  });

  it("突围：outcome=retreat，战利品池保留", () => {
    let s = addLoot(stepGauntlet(waved(), {}).state, [{ name: "镖银" }]);
    s = nextWave(s, "retreat");
    expect(s.phase).toBe(GAUNTLET_PHASE.OVER);
    expect(s.outcome).toBe("retreat");
    expect(s.lootPool).toEqual([{ name: "镖银" }]);
  });

  it("sideVitality 计入后续波次，倒下记 0", () => {
    const g = waved();
    expect(sideVitality(g, "ally")).toBeCloseTo(110 / 180);
    expect(sideVitality(g, "enemy")).toBeCloseTo(300 / 400);
  });

  it("全托管跑分波战：喘息段自动续战直至分出胜负或到回合上限", () => {
    const g = createGauntlet({ allies: toUnits("ally", npcsA), waves: [toUnits("enemy", npcsB.slice(0, 1)), toUnits("enemy", npcsB.slice(1))] });
    const { state, log } = autoRunGauntlet(g, { seed: 21, maxRounds: 80 });
    expect(state.phase).toBe(GAUNTLET_PHASE.OVER);
    expect(["win", "lose", "draw"]).toContain(state.outcome);
    expect(log.length).toBe(state.round);
    for (const r of log) expect(r.ally.length).toBeLessThanOrEqual(FIELD_MAX);
  });

  it("回合上限到点按剩余气血占比判胜负", () => {
    const g = createGauntlet({ allies: toUnits("ally", npcsA), enemies: toUnits("enemy", npcsB) });
    const { state } = autoRunGauntlet(g, { seed: 21, maxRounds: 1 });
    const a = sideVitality(state, "ally");
    const b = sideVitality(state, "enemy");
    expect(state.outcome).toBe(a === b ? "draw" : a > b ? "win" : "lose");
  });

  it("种子非法直接拒绝", () => {
    expect(() => autoRunGauntlet(createGauntlet({}), { seed: -1 })).toThrow(RangeError);
  });
});

describe("Review 回归：回合上限判胜按开局总气血", () => {
  it("退场的倒下者仍计入分母：甲方折一人余二人满血 < 乙方三人各七成", () => {
    let g = createGauntlet({
      allies: [unit("a1", "ally"), unit("a2", "ally"), unit("a3", "ally")],
      enemies: [unit("e1", "enemy", [70, 100]), unit("e2", "enemy", [70, 100]), unit("e3", "enemy", [70, 100])],
    });
    g = { ...g, allyField: [down(g.allyField[0]), g.allyField[1]] };
    g = stepGauntlet(g, {}).state;
    expect(g.allyField.map((u) => u.id)).toEqual(["a3", "a2"]);
    expect(sideVitality(g, "ally")).toBeCloseTo(200 / 300);
    expect(sideVitality(g, "enemy")).toBeCloseTo(210 / 300);
  });

  it("倒下者只记一次 fallen：队列空了留场的倒下者每回合不重复登记", () => {
    let g = createGauntlet({ allies: [unit("a1", "ally"), unit("a2", "ally")], enemies: [down(unit("e1", "enemy")), unit("e2", "enemy")] });
    g = stepGauntlet(g, {}).state;
    g = stepGauntlet(g, {}).state;
    expect(g.fallen).toEqual([]);
    expect(g.enemyField[0].alive).toBe(false);
  });
});

describe("refillAllyField：玩家那一格倒了也不被替补顶掉（PR #952 Review）", () => {
  const u = (id, alive = true) => ({ id, name: id, alive, hp: alive ? [10, 10] : [0, 10] });
  it("玩家先倒：留在原位（倒地态），替补只补同伴空位", () => {
    const { field, queue } = refillAllyField([u(PLAYER_UNIT_ID, false), u("ally1")], [u("sub1"), u("sub2")]);
    expect(field.map((x) => x.id)).toEqual([PLAYER_UNIT_ID, "ally1"]);
    expect(field[0].alive).toBe(false);
    expect(queue.map((x) => x.id)).toEqual(["sub1", "sub2"]);
  });
  it("同伴倒下：替补原位顶上，玩家不动", () => {
    const { field, queue } = refillAllyField([u(PLAYER_UNIT_ID), u("ally1", false)], [u("sub1")]);
    expect(field.map((x) => x.id)).toEqual([PLAYER_UNIT_ID, "sub1"]);
    expect(queue).toEqual([]);
  });
  it("玩家与同伴都倒：同伴空位由替补补上，玩家仍是倒地态不被冒名", () => {
    const { field } = refillAllyField([u(PLAYER_UNIT_ID, false), u("ally1", false)], [u("sub1")]);
    expect(field.map((x) => [x.id, x.alive])).toEqual([[PLAYER_UNIT_ID, false], ["sub1", true]]);
  });
  it("没有玩家单位：照常替补", () => {
    const { field } = refillAllyField([u("a", false), u("b")], [u("c")]);
    expect(field.map((x) => x.id)).toEqual(["c", "b"]);
  });
  it("团战屏按真实身份取玩家单位、己方替补走 refillAllyField", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync("src/ui/screens/TeamDuelScreen.jsx", "utf8");
    expect(src).toContain("const playerUnit = allyUnits.find((u) => u.id === PLAYER_UNIT_ID)");
    expect(src).toContain("refillAllyField(withHist(updatedAlly), allyQueueRef.current)");
    expect(src).not.toMatch(/refillField\(withHist\(updatedAlly\)/);
  });
});
