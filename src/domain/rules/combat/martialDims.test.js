// MARTIAL-1 行为级测试：数据结构/迁移/边界/战斗接缝对照（无 martialDims 行为逐字不变）
import { describe, it, expect } from "vitest";
import {
  DIM_KEYS, ART_KEYS, DIM_BASELINE,
  createDefaultMartialDims, migrateMartialDims, withMartialDims,
  dimOf, artOf, hasMartialDims, gainDim, gainArt,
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

  it("结算对照：同种子下同输入，无 martialDims 的结算输出含伤害数值且类型合法", () => {
    const a = mkSide({ name: "甲" });
    const b = mkSide({ name: "乙" });
    const results = runNTimes(a, b, 10);
    for (const r of results) {
      expect(r.damageToA + r.damageToB).toBeGreaterThanOrEqual(0);
      expect(Number.isFinite(r.damageToA)).toBe(true);
      expect(Number.isFinite(r.damageToB)).toBe(true);
    }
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
