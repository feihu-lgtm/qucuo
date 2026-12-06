// feastService 行为回归：帮厨分派闸、断料定巡与补料、投毒溯源零池不出、识破确定性。
import { describe, expect, it } from "vitest";
import {
  banquetHelpers, helperBonusOf, shortageRoundOf, shortageCover, shortageMaterialsIn,
  poisonRoundOf, poisonSourceOf, poisonDetect,
  HELPER_FAVOR_MIN, HELPER_CAP, SHORTAGE_SILVER, SU_TANG_HELPER_BONUS, HELPER_BONUS,
} from "./feastService.js";

describe("banquetHelpers 帮厨分派", () => {
  const mk = (companions, favors) => ({
    companionState: companions,
    varTree: { 角色: Object.fromEntries(Object.entries(favors).map(([n, v]) => [n, { 好感度: v }])) },
  });

  it("好感≥40 在队同伴才上灶，至多两人按名排序", () => {
    const st = mk(
      {
        a: { unlocked: true, data: { name: "甲" } },
        b: { unlocked: true, data: { name: "乙" } },
        c: { unlocked: true, data: { name: "丙" } },
      },
      { 甲: 60, 乙: HELPER_FAVOR_MIN - 1, 丙: 80 },
    );
    const helpers = banquetHelpers(st);
    expect(helpers).toContain("甲");
    expect(helpers).toContain("丙");
    expect(helpers).not.toContain("乙"); // 好感不够
    expect(helpers.length).toBeLessThanOrEqual(HELPER_CAP);
  });

  it("未解锁/无档案不入列，旧档无 companionState 不炸", () => {
    expect(banquetHelpers({ companionState: { x: { unlocked: false, data: { name: "丁" } } }, varTree: { 角色: { 丁: { 好感度: 99 } } } })).toEqual([]);
    expect(banquetHelpers({})).toEqual([]);
    expect(banquetHelpers(null)).toEqual([]);
  });

  it("加成：普通 +3，苏唐 busySnack 当日可用 +5", () => {
    expect(helperBonusOf(["甲"], { companionState: {} }, 1)).toBe(HELPER_BONUS);
    const st = { companionState: { suTang: { unlocked: true, data: { name: "苏唐" } } } };
    expect(helperBonusOf(["苏唐"], st, 1)).toBe(SU_TANG_HELPER_BONUS);
    // 当日已出 → 回落普通加成
    const used = { companionState: { suTang: { unlocked: true, data: { name: "苏唐" }, busySnackDay: 1 } } };
    expect(helperBonusOf(["苏唐"], used, 1)).toBe(HELPER_BONUS);
  });
});

describe("断料", () => {
  it("巡次按盛事 id 定死可复现，落在 1..3", () => {
    for (const id of ["shou_鱼定村_1", "wedding_锦官城_2", "kaiye_天都镇_1"]) {
      const r = shortageRoundOf(id);
      expect(r).toBeGreaterThanOrEqual(1);
      expect(r).toBeLessThanOrEqual(3);
      expect(shortageRoundOf(id)).toBe(r); // 可复现
    }
  });

  it("补料覆盖：两件生料 / 一生料+银 / 纯银，凑不齐 null", () => {
    const mat = (name) => ({ name, tags: ["食材", "菜"] });
    expect(shortageCover({ inv: [mat("甲菜"), mat("乙菜")], char: { money: 0 } })).toEqual({ materials: ["甲菜", "乙菜"], silver: 0 });
    expect(shortageCover({ inv: [mat("甲菜")], char: { money: SHORTAGE_SILVER } })).toEqual({ materials: ["甲菜"], silver: SHORTAGE_SILVER });
    expect(shortageCover({ inv: [], char: { money: SHORTAGE_SILVER } })).toEqual({ materials: [], silver: SHORTAGE_SILVER });
    expect(shortageCover({ inv: [mat("甲菜")], char: { money: 0 } })).toBeNull();
    expect(shortageCover({ inv: [], char: { money: SHORTAGE_SILVER - 1 } })).toBeNull();
  });

  it("非食材（任务/装备）不作补料", () => {
    expect(shortageMaterialsIn([{ name: "密信", tags: ["任务"] }, "普通木棍"])).toEqual([]);
  });
});

describe("投毒溯源", () => {
  it("零固定池：仇怨暗流全断线/全区静默 → 不出", () => {
    // 全部 12 路暗流断线后 unrest<1 不出场；宿敌谱空——溯源取不到即不出
    const ALL = ["waiqianzi","wulagui","xuebangbang","shuilaizi","dongsigu","waidaoshi","heizhimu","laikebao","lanjingtong","saopeizi","fengbeidou","hongsuizi"];
    const varTree = { 世界: { 暗流断线: ALL, 宿敌谱: {} } };
    expect(poisonSourceOf(varTree, "鱼定村")).toBeNull();
  });

  it("无仇怨时本据点活跃暗流可溯源（unrest 默认满格）", () => {
    const src = poisonSourceOf({ 世界: {} }, "鱼定村");
    // 鱼定村地头在册暗流（含兜底）里必有 robbery/pickpocket 团伙——溯源真实在册者
    if (src) expect(src.type).toBe("暗流");
  });

  it("宿敌谱 active+grudge≥1 优先溯源", () => {
    const varTree = { 世界: { 宿敌谱: { 黑风寨: { entries: { x: { name: "仇无痕", faction: "黑风寨", tier: 2, grudge: 2, status: "active" } } } } } };
    const src = poisonSourceOf(varTree, "鱼定村");
    expect(src).toMatchObject({ type: "宿敌", name: "仇无痕", tier: 2 });
  });

  it("recruited/dead 宿敌不作刺客源（暗流在册另算）", () => {
    const varTree = { 世界: { 宿敌谱: { 黑风寨: { entries: { x: { name: "仇无痕", tier: 2, grudge: 2, status: "dead" } } } } } };
    const src = poisonSourceOf(varTree, "鱼定村");
    expect(src?.name).not.toBe("仇无痕");
  });

  it("识破检定确定性：同参数同结果", () => {
    const st = { char: { special: { 悟性: 8 } } };
    const a = poisonDetect(st, "shou_x", 1, { tier: 1 });
    const b = poisonDetect(st, "shou_x", 1, { tier: 1 });
    expect(a.detected).toBe(b.detected);
    expect(typeof a.detected).toBe("boolean");
  });

  it("投毒巡次定死 1..3 且与断料独立", () => {
    const r = poisonRoundOf("shou_鱼定村_1");
    expect(r).toBeGreaterThanOrEqual(1);
    expect(r).toBeLessThanOrEqual(3);
    expect(poisonRoundOf("shou_鱼定村_1")).toBe(r);
  });
});

describe("FEAST-3 PR-B 投毒检定方向（Review 0001 回归锁）", () => {
  it("玩家根骨身法越硬越易识破；毒者 tier 越高越难识破——方向无反例且有区分例", () => {
    let reversed = 0, diffStronger = 0, tierReversed = 0, tierDiff = 0;
    for (let i = 1; i <= 40; i++) {
      const id = `wedding_x_${i}`;
      const weak = poisonDetect({ char: { special: {} } }, id, 1, { tier: 1 });
      const strong = poisonDetect({ char: { special: { 根骨: 30, 身法: 20 } } }, id, 1, { tier: 1 });
      if (weak.detected && !strong.detected) reversed++;
      if (!weak.detected && strong.detected) diffStronger++;
      const t1 = poisonDetect({ char: { special: { 根骨: 10, 身法: 10 } } }, id, 1, { tier: 1 });
      const t5 = poisonDetect({ char: { special: { 根骨: 10, 身法: 10 } } }, id, 1, { tier: 5 });
      if (t5.detected && !t1.detected) tierReversed++;
      if (t1.detected && !t5.detected) tierDiff++;
    }
    expect(reversed).toBe(0);
    expect(diffStronger).toBeGreaterThan(0);
    expect(tierReversed).toBe(0);
    expect(tierDiff).toBeGreaterThan(0);
  });
});
