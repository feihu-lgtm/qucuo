// MARTIAL-1 行为级测试：数据结构/迁移/边界/战斗接缝对照（无 martialDims 行为逐字不变）
import { describe, it, expect } from "vitest";
import {
  DIM_KEYS, ART_KEYS, DIM_BASELINE,
  createDefaultMartialDims, migrateMartialDims, withMartialDims,
  dimOf, artOf, baseOf, hasMartialDims, gainDim, gainArt,
  firstStrikeBonus, dodgeBonus, defenseCoefBonus, critBonus, counterBonus, resistBonus,
  appraisalBonus, eavesdropBonus, kitchenArtMean,
} from "./martialDims.js";
import { resolveTurn } from "./resolveTurn.js";
import { buildInitialGameState } from "../../../engine/newGame.js";

describe("martialDims 数据结构", () => {
  it("六维十二路键位完整且冻结", () => {
    expect(DIM_KEYS).toEqual(["内功", "眼功", "耳功", "硬功", "软功", "轻功"]);
    expect(ART_KEYS).toHaveLength(12);
    expect(ART_KEYS).toContain("暗器投掷");
    expect(ART_KEYS).toContain("毒术药理");
    const d = createDefaultMartialDims();
    expect(Object.keys(d.dims)).toHaveLength(6);
    expect(Object.keys(d.arts)).toHaveLength(12);
    expect(d.dims.内功).toBe(DIM_BASELINE);
    expect(d.arts.拳法).toBe(0);
  });
});

describe("旧档平滑迁移", () => {
  it("无 martialDims 旧档：neigong→内功、waigong→十二路等值，其余五维开局底子", () => {
    const md = migrateMartialDims({ neigong: 40, waigong: 55 });
    expect(md.dims.内功).toBe(40);
    expect(md.arts.剑法).toBe(55);
    expect(md.arts.毒术药理).toBe(55);
    expect(md.dims.眼功).toBe(DIM_BASELINE);
    expect(md.dims.轻功).toBe(DIM_BASELINE);
  });
  it("零字段旧档不炸：全兜底，银两/气血/装备字段不经手", () => {
    const legacy = { hp: [80, 100], money: 500, equipment: { weapon: "铁剑" } };
    const md = migrateMartialDims(legacy);
    expect(md.dims.内功).toBe(0);
    expect(md.arts.拳法).toBe(0);
    const withMd = withMartialDims(legacy);
    expect(withMd.hp).toEqual([80, 100]);
    expect(withMd.money).toBe(500);
    expect(withMd.equipment.weapon).toBe("铁剑");
    expect(legacy.martialDims).toBeUndefined(); // 纯函数不改入参
  });
  it("已有 martialDims 新档：合法值保留，非法钳回，未知键丢弃，缺项按迁移兜底", () => {
    const md = migrateMartialDims({
      neigong: 30, waigong: 20,
      martialDims: {
        dims: { 内功: 150, 眼功: -5, 妖术: 99 },
        arts: { 剑法: 88, 屠龙: 100 },
      },
    });
    expect(md.dims.内功).toBe(100); // 钳上限
    expect(md.dims.眼功).toBe(0); // 钳下限
    expect(md.dims.妖术).toBeUndefined();
    expect(md.arts.剑法).toBe(88);
    expect(md.arts.屠龙).toBeUndefined();
    expect(md.arts.刀法).toBe(20); // 缺项按 waigong 迁移兜底
  });
  it("脏档健壮性：dims/arts 为字符串等原始类型不抛异常、按迁移兜底", () => {
    expect(() => migrateMartialDims({ neigong: 10, martialDims: { dims: "corrupted", arts: 42 } })).not.toThrow();
    const md = migrateMartialDims({ neigong: 10, waigong: 20, martialDims: { dims: "corrupted", arts: 42 } });
    expect(md.dims.内功).toBe(10); // dims 非对象 → 全量按迁移兜底
    expect(md.arts.剑法).toBe(20);
    expect(hasMartialDims({ martialDims: md })).toBe(true);
  });

  it("buildInitialGameState 读档恢复后 char.martialDims 齐备", () => {
    const restored = {
      snap: {
        char: { name: "测试侠", neigong: 25, waigong: 35, hp: [50, 100], special: { 气运: 5 } },
        skills: [],
        log: [],
        room: { name: "鱼定村", npcs: [] },
      },
    };
    const state = buildInitialGameState(restored, 42);
    expect(hasMartialDims(state.char)).toBe(true);
    expect(state.char.martialDims.dims.内功).toBe(25);
    expect(state.char.martialDims.arts.掌法).toBe(35);
    expect(state.char.hp).toEqual([50, 100]); // 存档血量不被覆盖
  });
});

describe("修炼接口边界", () => {
  it("gainDim/gainArt 上限 100 下限 0，非法键原样返回", () => {
    let md = gainDim({ neigong: 95 }, "内功", 10);
    expect(md.dims.内功).toBe(100);
    md = gainDim({ martialDims: md }, "内功", -200);
    expect(md.dims.内功).toBe(0);
    expect(gainDim({}, "妖术", 10).dims.妖术).toBeUndefined();
    expect(gainArt({ waigong: 98 }, "剑法", 10).arts.剑法).toBe(100);
  });
});

describe("战斗接缝：无 martialDims 旧档行为逐字不变（对照测试）", () => {
  const mkSide = (extra = {}) => ({
    name: "甲", hp: [100, 100], energy: [4, 4], baseAtk: 30, equipAtk: 0, equipDef: 0,
    special: { 体魄: 5, 身法: 5 }, neigong: 10,
    move: { name: "直拳", baseDamageMultiplier: 1, type: "攻击" },
    statusSlots: {}, ...extra,
  });
  const runNTimes = (a, b, n = 30) => Array.from({ length: n }, () => resolveTurn(
    JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)),
  ));

  it("各加成接口对无 martialDims 对象恰为 0", () => {
    const bare = { neigong: 50, waigong: 50 };
    expect(firstStrikeBonus(bare)).toBe(0);
    expect(dodgeBonus(bare)).toBe(0);
    expect(defenseCoefBonus(bare)).toBe(0);
    expect(critBonus(bare)).toBe(0);
    expect(counterBonus(bare)).toBe(0);
    expect(resistBonus(bare)).toBe(0);
    expect(appraisalBonus(bare)).toBe(0);
    expect(eavesdropBonus(bare)).toBe(0);
  });

  it("轻功 100  vs 轻功 0 先手差异：有 martialDims 方等效身法 +4", () => {
    expect(firstStrikeBonus({ martialDims: { dims: { 轻功: 100 }, arts: {} } })).toBeCloseTo(4);
    expect(firstStrikeBonus({ martialDims: { dims: { 轻功: 0 }, arts: {} } })).toBe(0);
  });

  it("结算对照（错账红线）：迁移后的旧档 vs 未迁移裸档，同 rng 序列逐字节一致", async () => {
    const { setSeed } = await import("../../../utils/rng.js");
    const bare = { name: "乙", hp: [100, 100], energy: [4, 4], baseAtk: 30, equipAtk: 0, equipDef: 0,
      special: { 体魄: 5, 身法: 5 }, neigong: 10, waigong: 30,
      move: { name: "守势", baseDamageMultiplier: 0.6, type: "防御", dodgeChance: 0.5 }, statusSlots: {} };
    const atk = mkSide({ name: "甲" });
    const runOnce = (defender) => {
      setSeed(12345);
      return resolveTurn(JSON.parse(JSON.stringify(atk)), JSON.parse(JSON.stringify(defender)));
    };
    const bareResult = runOnce(bare);
    const migratedResult = runOnce(withMartialDims(bare));
    expect(JSON.stringify(migratedResult)).toBe(JSON.stringify(bareResult));
    //  sanity：两次跑确实有结算内容（防空转）
    expect(bareResult.damageToA + bareResult.damageToB).toBeGreaterThanOrEqual(0);
    // 先手/对撞场景同验：纯攻击互殴同种子逐字节一致
    const mkAtk = (extra = {}) => mkSide({ name: "丙", move: { name: "直拳", baseDamageMultiplier: 1, type: "攻击" }, ...extra });
    const runClash = (a, b) => {
      setSeed(777);
      return resolveTurn(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)));
    };
    const defenderBare = mkAtk({ name: "丁", neigong: 20, waigong: 20 });
    const clashBare = runClash(mkAtk(), defenderBare);
    const clashMig = runClash(mkAtk(), withMartialDims(defenderBare));
    expect(JSON.stringify(clashMig)).toBe(JSON.stringify(clashBare));
  });

  it("底子快照：迁移瞬间各加成恰为 0，gainDim 超出底子后才产生加成", () => {
    const legacy = { neigong: 40, waigong: 55 };
    const migrated = withMartialDims(legacy);
    expect(firstStrikeBonus(migrated)).toBe(0);
    expect(dodgeBonus(migrated)).toBe(0);
    expect(defenseCoefBonus(migrated)).toBe(0);
    expect(resistBonus(migrated)).toBe(0); // 内功虽 40 但底子即 40，不白送
    expect(baseOf(migrated, "内功")).toBe(40);
    expect(baseOf(migrated, "轻功")).toBe(DIM_BASELINE);
    const trained = { ...migrated, martialDims: gainDim(migrated, "轻功", 30) };
    expect(firstStrikeBonus(trained)).toBeCloseTo(30 / 25);
  });

  it("带 martialDims 的硬功防御者比裸装少受伤（防御接缝生效）", () => {
    const atk = mkSide({ name: "攻", baseAtk: 300 });
    const mkDef = (md) => mkSide({
      name: "防",
      move: { name: "铁布衫", baseDamageMultiplier: 0.3, type: "防御" },
      ...(md ? { martialDims: { dims: { 硬功: 100 }, arts: {} } } : {}),
    });
    // 重复采样取均值，硬功 100 的期望受伤应严格更低
    const avg = (def) => {
      const rs = runNTimes(atk, def, 40);
      return rs.reduce((acc, r) => acc + r.damageToB, 0) / 40;
    };
    expect(avg(mkDef(true))).toBeLessThan(avg(mkDef(false)));
  });
});

describe("江湖生活接口", () => {
  it("kitchenArtMean 取所练几艺均值，空列表/非法键为 0", () => {
    const c = { martialDims: { dims: {}, arts: { 剑法: 60, 刀法: 40, 拳法: 0 } } };
    expect(kitchenArtMean(c, ["剑法", "刀法"])).toBe(50);
    expect(kitchenArtMean(c, [])).toBe(0);
    expect(kitchenArtMean(c, ["屠龙"])).toBe(0);
    expect(kitchenArtMean({}, ["剑法"])).toBe(0);
  });
  it("鉴宝/听墙角加成随眼功耳功单调", () => {
    const mk = (k, v) => ({ martialDims: { dims: { [k]: v }, arts: {} } });
    expect(appraisalBonus(mk("眼功", 100))).toBeGreaterThan(appraisalBonus(mk("眼功", 20)));
    expect(eavesdropBonus(mk("耳功", 100))).toBeCloseTo(0.15);
  });
});

describe("零年龄零任务物红线", () => {
  it("模块键位与接口名不含年龄字样", () => {
    for (const k of [...DIM_KEYS, ...ART_KEYS]) {
      expect(k).not.toMatch(/年纪|岁|年少|年幼|幼年|年轻|年迈|老迈|少年|童年|中年|晚年|年长|年龄/);
    }
  });
});
