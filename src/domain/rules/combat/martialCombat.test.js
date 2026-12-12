// 六维十二路大一统 PR B（B1–B5）：十八功口径、NPC 对称、看破/闪身/卸劲反手、战斗收尾练功、战报标签。
// random 换成计数版脚本序列：锁住掷骰次数，裸单位不得多耗随机数。
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const rng = vi.hoisted(() => ({ seq: [], calls: 0 }));
vi.mock("../../../utils/rng.js", async (orig) => ({
  ...(await orig()),
  random: () => { rng.calls += 1; return rng.seq.length ? rng.seq.shift() : 0.99; },
}));

const { resolveTurn } = await import("./resolveTurn.js");
const { speedOf } = await import("./withdraw.js");
const { setMartialV2 } = await import("./martialScale.js");
const { ensureMartialV2 } = await import("./martialMigrateV2.js");
const {
  npcCombatDims, strengthTier, genGuTier, speedOfV2, atkOfV2, rollCrit, dodgeChanceV2,
} = await import("./martialCombat.js");
const { battlePracticeDelta } = await import("./martialBattlePractice.js");
const { buildEnemyUnit, buildPlayerUnit } = await import("./teamUnits.js");
const { buildDuelReportRounds } = await import("./duelReport.js");
const { formatClashFact } = await import("./clashFact.js");

const SWORD = { id: "kf_classic_liangyi", name: "两仪剑法", type: "招式", stage: "入门", active: true };
const playerMd = () => ensureMartialV2({ special: { 体魄: 6, 根骨: 5, 身法: 7, 悟性: 4 }, hp: [118, 118] }, { isNew: true, skills: [SWORD] }).char.martialDims;
const withDims = (md, patch) => ({ ...md, dims: { ...md.dims, ...patch } });
const side = (move, extra = {}) => ({ move, hp: [500, 500], energy: [10, 10], special: { 体魄: 5, 根骨: 5, 身法: 5 }, baseAtk: 40, neigong: 20, waigong: 20, ...extra });
const ATK = { name: "两仪剑法", type: "攻击", baseDamageMultiplier: 1, sourceSkill: "两仪剑法" };
const DEF = { name: "坚桩功", type: "防御", baseDamageMultiplier: 0.6 };

beforeEach(() => { rng.seq = []; rng.calls = 0; });
afterEach(() => setMartialV2(false));

describe("B1 十八功口径与验收基线", () => {
  it("开局基线：力道 0.936、护体 0.931、架招 1.024、先手 3.5、看破 0.9%、卸劲 1.26%", () => {
    const s = { martialDims: playerMd() };
    expect(0.8 + 0.04 * strengthTier(s)).toBeCloseTo(0.936, 3);
    expect(0.8 + 0.04 * genGuTier(s)).toBeCloseTo(0.931, 3);
    expect(1 + s.martialDims.dims.硬功 / 500).toBeCloseTo(1.024, 3);
    expect(speedOfV2(s)).toBe(3.5);
    expect(s.martialDims.dims.眼功 / 1000).toBeCloseTo(0.009, 4);
    expect(Math.min(0.14, s.martialDims.dims.软功 * 0.0014)).toBeCloseTo(0.0126, 4);
  });
  it("出招熟练度缩放攻击：剑法 17 高于兼容外功时攻击上浮，破境等装配期倍率保留", () => {
    const s = side(ATK, { martialDims: playerMd(), baseAtk: 66, waigong: 15 });
    expect(atkOfV2(s, ATK)).toBeGreaterThan(66);
    expect(Math.abs(atkOfV2({ ...s, baseAtk: 132 }, ATK) - atkOfV2(s, ATK) * 2)).toBeLessThanOrEqual(1);
  });
  it("裸单位逐字照旧且不多掷：攻对攻无闪避无暴击，random 只为同速掷一次", () => {
    const r = resolveTurn(side(ATK), side(ATK));
    expect(rng.calls).toBe(1);
    expect(r.critA).toBeUndefined();
    expect(r.softCounterB).toBeUndefined();
  });
  it("撤退：裸单位身法 0 不再被当成 5", () => {
    expect(speedOf({ special: { 身法: 0 } })).toBe(0);
    expect(speedOf({ special: {} })).toBe(5);
  });
});

describe("B2 NPC 对称", () => {
  const npc = { name: "鱼定村大娘", special: { 体魄: 6, 根骨: 4, 身法: 7, 悟性: 5 }, neigong: 30, waigong: 25, baseAtk: 50 };
  it("临时派生的十八功让攻、力道、护体、先手与现行逐字一致", () => {
    const s = side(ATK, { ...npc, martialDims: npcCombatDims(npc) });
    expect(atkOfV2(s, ATK)).toBe(50);
    expect(strengthTier(s)).toBe(6);
    expect(genGuTier(s)).toBe(4);
    expect(speedOfV2(s)).toBe(7);
    expect(s.martialDims.dims).toMatchObject({ 内功: 30, 硬功: 59, 轻功: 77, 眼功: 41 });
  });
  it("九天鹏举（七维 8）各基本功取 90", () => {
    const md = npcCombatDims({ special: { 体魄: 8, 身法: 8, 悟性: 8 } });
    expect([md.dims.硬功, md.dims.轻功, md.dims.眼功]).toEqual([90, 90, 90]);
  });
  it("开关关时装配不挂十八功，开时玩家与 NPC 都挂", () => {
    expect(buildEnemyUnit(npc).martialDims).toBeUndefined();
    setMartialV2(true);
    expect(buildEnemyUnit(npc).martialDims.version).toBe(2);
    const p = buildPlayerUnit({ playerChar: { special: {}, hp: [100, 100], martialDims: playerMd() }, combatBuff: { waigong: 5 } });
    expect(p.martialDims.version).toBe(2);
    expect(p.waigongBuff).toBe(5);
  });
});

describe("B3 看破 / 闪身 / 卸劲反手", () => {
  it("看破只乘出手伤害；被闪开即清除", () => {
    const eye = withDims(playerMd(), { 眼功: 400 });
    const a = side(ATK, { martialDims: eye, waigong: 15 });
    const plain = resolveTurn({ ...a, martialDims: withDims(eye, { 眼功: 0 }) }, side({ name: "运气", type: "状态" }));
    rng.seq = [0.1];
    const r = resolveTurn(a, side({ name: "运气", type: "状态" }));
    expect(r.critA).toBe(true);
    expect(r.damageToB).toBe(Math.round(plain.damageToB * 1.5));
    rng.seq = [0.1];
    const dodged = resolveTurn(a, side({ name: "讨饭手", type: "防御", dodgeChance: 1 }));
    expect(dodged.dodgeSuccessB).toBe(true);
    expect(dodged.critA).toBe(false);
  });
  it("forceCrit 必暴不掷骰，倍率不低于普通暴击（烈焰拳 1.4 取 1.5）", () => {
    const fire = { ...ATK, name: "烈焰拳", sourceSkill: "烈焰拳", forceCrit: { multiplier: 1.4 } };
    const s = side(fire, { martialDims: playerMd() });
    rng.calls = 0;
    expect(rollCrit(s)).toBe(1.5);
    expect(rng.calls).toBe(0);
    expect(rollCrit(side({ ...fire, forceCrit: true }, { martialDims: playerMd() }))).toBe(1.8);
  });
  it("闪身概率钳 [0, 0.60]，无来袭不掷骰", () => {
    expect(dodgeChanceV2(side({ type: "防御", dodgeChance: 0.9 }, { martialDims: playerMd() }), 0)).toBe(0.6);
    expect(dodgeChanceV2(side({ type: "防御" }, { martialDims: playerMd() }), 0.5)).toBe(0);
    const calm = side({ name: "运气", type: "状态", dodgeChance: 0.5 }, { martialDims: playerMd() });
    rng.calls = 0;
    const r = resolveTurn(calm, side({ name: "运气", type: "状态" }));
    expect(r.dodgeSuccessA).toBe(false);
    expect(r.notes).not.toContain("闪身避开");
    expect(rng.calls).toBe(0); // 双方都没有来袭，也没掷状态
  });
  it("卸劲反手：常规架招掷中反打 0.2 × 来劲；架方被击杀不反手；被闪开撤销", () => {
    const soft = withDims(playerMd(), { 软功: 100 });
    const blocker = side(DEF, { martialDims: soft });
    rng.seq = [0.0, 0.99]; // 先掷卸劲（中），再掷架方闪身（不中）
    const r = resolveTurn(side(ATK), blocker);
    expect(r.softCounterB).toBeGreaterThan(0);
    expect(r.damageToA).toBe(r.softCounterB);
    rng.seq = [0.99];
    const dead = resolveTurn(side(ATK, { baseAtk: 999 }), { ...blocker, hp: [1, 500] });
    expect(dead.softCounterB).toBeUndefined();
    rng.seq = [0.0, 0.0]; // 卸劲中，但架方闪开了：反手撤销
    const dodged = resolveTurn(side(ATK), blocker);
    expect(dodged.dodgeSuccessB).toBe(true);
    expect(dodged.softCounterB).toBe(0);
    expect(dodged.damageToA).toBe(0);
  });
  it("招式自带反击比率时加软功 / 1000，不另掷卸劲", () => {
    const counter = { ...DEF, onCounterSuccessDamageRatio: 0.5 };
    const base = resolveTurn(side(ATK), side(counter));
    rng.seq = [0.99]; rng.calls = 0;
    const r = resolveTurn(side(ATK), side(counter, { martialDims: withDims(playerMd(), { 软功: 100 }) }));
    expect(r.damageToA).toBeGreaterThan(base.damageToA);
    expect(r.softCounterB).toBeUndefined();
  });
});

describe("B4 战斗收尾练功", () => {
  const log = [
    { round: 1, playerMove: { ...ATK }, npcMove: DEF, result: { damageToA: 5, critA: true } },
    { round: 2, playerMove: { ...ATK }, npcMove: ATK, result: { dodgeSuccessA: true } },
    { round: 3, playerMove: DEF, npcMove: ATK, result: { softCounterA: 4 } },
  ];
  it("一场只统计一次：最常用外功、挨打架招、闪身、看破、卸劲；获胜外功再 +1", () => {
    expect(battlePracticeDelta(log, { outcome: "win" })).toEqual({
      dims: { 硬功: 0.5, 轻功: 0.5, 耳功: 0.5, 眼功: 0.5, 软功: 0.5 }, arts: { 剑法: 2 },
    });
    expect(battlePracticeDelta(log, { outcome: "lose" }).arts).toEqual({ 剑法: 1 });
  });
  it("团战条目按 actor/target 认玩家；无细节的自动战斗按玩家攻招记出招", () => {
    const team = [{ round: 1, lines: [{ actor: { id: "player", move: ATK }, target: { id: "x" }, result: { critA: true } }] }];
    expect(battlePracticeDelta(team, { outcome: "lose" })).toEqual({ dims: { 眼功: 0.5 }, arts: { 剑法: 1 } });
    expect(battlePracticeDelta([{ round: 1, teamText: "x" }], { outcome: "win", fallbackMoves: [DEF, ATK] }).arts).toEqual({ 剑法: 2 });
  });
});

describe("B5 战报与交锋事实标签", () => {
  it("看破、卸劲反手进战报附注；缺省时句子逐字不变", () => {
    const entry = { round: 1, playerMove: ATK, npcMove: DEF, result: { damageToB: 9, critA: true, softCounterB: 3, damageToA: 3, nameA: "你", nameB: "大娘" } };
    const text = buildDuelReportRounds([entry])[0].text;
    expect(text).toContain("你 看破");
    expect(text).toContain("大娘 卸劲反手");
    const args = { a: { name: "你", isPlayer: true, move: ATK, hp: 80, maxHp: 100 }, b: { name: "大娘", move: DEF, hp: 50, maxHp: 100 }, dmgToB: 10, dmgToA: 3 };
    const plainFact = formatClashFact(args).promptFact;
    expect(plainFact).not.toContain("看破");
    const tagged = formatClashFact({ ...args, critA: true, softB: true }).promptFact;
    expect(tagged).toContain("看破破绽");
    expect(tagged).toContain("卸劲反手");
  });
});
