// 起灶统一 · 轨道 H（线 9）：食材与成菜永久保鲜、坛藏/老卤/晾腊越陈越香、黑暗料理与沤肥照旧回归单测。
import { describe, expect, it } from "vitest";
import {
  AGING_KINDS, AGING_PROFILES, PRESERVATION_STATE, QUALITY_LADDER,
  agingKindOf, applyQualitySteps, evaluateAging, isDarkOrCompostItem,
  isPerishableItem, isPreservedItem, preserveDishEntry, preserveItem,
} from "./preservation.js";
import {
  freshnessOf, isSpoilingSoon, pouchFreshnessRule, pouchView, shelfDaysOf,
} from "../economy/pouch.js";
import { cookScore, shelveItem } from "../economy/cookArt.js";
import { judgeFreestyleCook } from "../economy/cookAlchemy.js";
import {
  compostLedgerOf, compostSpoiled, isDeliberateDarkCook, rollGardenHarvest, spoiledCountOf,
} from "../economy/spoilage.js";
import {
  cellarBrewingRule, cellarOf, harvestQualityOf, harvestTank, settleCellarUp,
} from "./cellarBrewing.js";

const meat = (extra = {}) => ({ name: "牦牛腱子肉", tags: ["食材", "肉"], quality: "白", bornDay: 0, ...extra });
const fish = (extra = {}) => ({ name: "青衣江团鱼", tags: ["食材", "鱼"], quality: "绿", bornDay: 0, ...extra });
const dish = (extra = {}) => ({ name: "回锅肉", category: "food", tags: ["食品", "菜肴"], quality: "绿", bornDay: 0, ...extra });

describe("perishable: false 跳过食材与成菜掉鲜过期", () => {
  it("单件 perishable: false 的生鲜肉/鱼/菜永不掉鲜不过期", () => {
    for (const it of [meat({ perishable: false }), fish({ perishable: false }), { name: "熊山松茸", tags: ["食材", "菜"], bornDay: 0, perishable: false }]) {
      expect(isPreservedItem(it)).toBe(true);
      expect(isPerishableItem(it)).toBe(false);
      expect(shelfDaysOf(it)).toBeNull();
      const f = freshnessOf(it, 999);
      expect(f).toEqual({ state: PRESERVATION_STATE.ETERNAL, daysLeft: null });
      expect(isSpoilingSoon(f)).toBe(false);
    }
  });

  it("策略级 { perishable: false } 跳过普通食材袋掉鲜与盖戳", () => {
    const rawFish = fish({ bornDay: 0 });
    expect(shelfDaysOf(rawFish, { perishable: false })).toBeNull();
    expect(freshnessOf(rawFish, 999, 0, { perishable: false })).toEqual({ state: "不坏", daysLeft: null });

    const view = pouchView([meat({ bornDay: 0 }), fish({ bornDay: 0 })], 999, { perishable: false });
    expect(view.spoilingCount).toBe(0);
    expect(view.cells.every((c) => c.freshness.state === "不坏" && !c.spoiling)).toBe(true);

    const state = { time: 24 * 5, perishable: false, inv: [{ name: "牦牛腱子肉" }, { name: "青衣江团鱼" }] };
    expect(pouchFreshnessRule.run(state)).toBeNull();
  });

  it("单件 perishable: false 的食材不触发 pouchFreshnessRule 盖 bornDay，shelveItem 原样透传", () => {
    const state = {
      time: 24 * 7,
      inv: [{ name: "牦牛腱子肉", perishable: false }, { name: "熊山花椒" }],
    };
    expect(pouchFreshnessRule.run(state)).toBeNull();
    const preserved = meat({ perishable: false });
    expect(shelveItem(preserved, 10)).toBe(preserved);
  });

  it("成菜与菜库条目经 preserveItem / preserveDishEntry 标记永久保鲜且不碰其他字段", () => {
    const cooked = preserveItem({ ...dish(), shelvedDay: 2, expireDay: 5, portions: 3 });
    expect(cooked.perishable).toBe(false);
    expect(cooked.bornDay).toBeUndefined();
    expect(cooked.shelvedDay).toBeUndefined();
    expect(cooked.expireDay).toBeUndefined();
    expect(cooked.portions).toBe(3);
    expect(freshnessOf(cooked, 9999)).toEqual({ state: "不坏", daysLeft: null });

    const entry = preserveDishEntry({ seq: 4, name: "鱼香肉丝", portions: 2, by: "玩家" });
    expect(entry).toEqual({ seq: 4, name: "鱼香肉丝", portions: 2, by: "玩家", perishable: false });
  });

  it("perishable: false 食材下锅评分零掉鲜惩罚", () => {
    const freshScore = cookScore({
      special: { 体魄: 5, 身法: 5, 根骨: 5, 悟性: 5 },
      techniqueId: "炒",
      items: [meat({ bornDay: 100 })],
      day: 100,
    });
    const preservedScore = cookScore({
      special: { 体魄: 5, 身法: 5, 根骨: 5, 悟性: 5 },
      techniqueId: "炒",
      items: [meat({ bornDay: 0, perishable: false })],
      day: 999,
    });
    expect(preservedScore.parts.synergy).toBe(freshScore.parts.synergy);
    expect(preservedScore.total).toBe(freshScore.total);
  });
});

describe("坛藏 / 老卤 / 晾腊 越陈越香", () => {
  it("三类工艺齐备且各自档位按天数单调递增、永不酸败降质", () => {
    expect(AGING_KINDS).toEqual(["坛藏", "老卤", "晾腊"]);
    for (const kind of AGING_KINDS) {
      const tiers = AGING_PROFILES[kind].tiers;
      expect(tiers.length).toBeGreaterThanOrEqual(4);
      let prev = null;
      for (const day of [0, 2, 5, 10, 20, 365]) {
        const res = evaluateAging({ name: `${kind}测试物`, agingKind: kind, bornDay: 0 }, day);
        expect(res.kind).toBe(kind);
        expect(res.perishable).toBe(false);
        expect(res.spoiled).toBe(false);
        expect(res.degraded).toBe(false);
        if (prev) {
          expect(res.scoreBonus).toBeGreaterThanOrEqual(prev.scoreBonus);
          expect(res.valueMul).toBeGreaterThanOrEqual(prev.valueMul);
          expect(res.qualitySteps).toBeGreaterThanOrEqual(prev.qualitySteps);
        }
        prev = res;
      }
      expect(prev.scoreBonus).toBeGreaterThan(0);
      expect(prev.valueMul).toBeGreaterThan(1);
      expect(prev.qualitySteps).toBeGreaterThanOrEqual(2);
    }
  });

  it("支持 agingKind / preserveKind / craft / tags 四种识别，且非三类返回 null", () => {
    expect(agingKindOf({ agingKind: "坛藏" })).toBe("坛藏");
    expect(agingKindOf({ preserveKind: "老卤" })).toBe("老卤");
    expect(agingKindOf({ craft: "晾腊" })).toBe("晾腊");
    expect(agingKindOf({ name: "风干牦牛肉", tags: ["食材", "肉", "晾腊"] })).toBe("晾腊");
    expect(agingKindOf({ name: "普通鲜肉", tags: ["食材", "肉"] })).toBeNull();
    expect(evaluateAging({ name: "普通鲜肉" }, 100)).toBeNull();
  });

  it("applyQualitySteps 只升不降并锁顶红品", () => {
    expect(QUALITY_LADDER[0]).toBe("白");
    expect(applyQualitySteps("白", 0)).toBe("白");
    expect(applyQualitySteps("白", 1)).toBe("绿");
    expect(applyQualitySteps("绿", 2)).toBe("紫");
    expect(applyQualitySteps("橙", 5)).toBe("红");
  });

  it("越陈越香食材在 freshnessOf 带出 aging 并在 cookScore 提高配合度", () => {
    const agedBeef = { name: "老卤牦牛肉", tags: ["食材", "肉", "老卤"], bornDay: 0 };
    const f = freshnessOf(agedBeef, 15);
    expect(f.state).toBe("不坏");
    expect(f.daysLeft).toBeNull();
    expect(f.aging.kind).toBe("老卤");
    expect(f.aging.stage).toBe("老汤");
    expect(f.aging.scoreBonus).toBe(11);

    const baseScore = cookScore({
      special: { 体魄: 5, 身法: 5, 根骨: 5, 悟性: 5 },
      techniqueId: "炖",
      items: [meat({ bornDay: 15 })],
      day: 15,
    });
    const agedScore = cookScore({
      special: { 体魄: 5, 身法: 5, 根骨: 5, 悟性: 5 },
      techniqueId: "炖",
      items: [agedBeef],
      day: 15,
    });
    expect(agedScore.parts.synergy).toBe(baseScore.parts.synergy + 11);
  });

  it("酒窖坛藏 perishable: false 逾期 30 天绝不酸败，起坛按陈香升档", () => {
    const tank = { id: "tk_aged", recipeId: "brew_qk_tian", downDay: 8, dueDay: 10, state: "brewing", perishable: false, agingKind: "坛藏" };
    const state = {
      time: 40 * 24, // 逾期 30 天
      inv: [],
      room: { name: "灶房" },
      char: { special: { 根骨: 5, 悟性: 5, 体魄: 5, 身法: 5 } },
      varTree: { 世界: { 酒窖: { tanks: [tank] } } },
      companionState: { suTang: { unlocked: false } },
    };

    // 跨日世界规则：只转 mature，绝不转 spoiled
    const ticked = cellarBrewingRule.run(state);
    expect(ticked).toBeTruthy();
    const vt = ticked.changes.varTree(state.varTree);
    expect(cellarOf(vt).tanks[0].state).toBe("mature");

    // 产物定质：越陈越香（老窖，qualitySteps=2），永不降质/酸败
    const q = harvestQualityOf(cellarOf(vt).tanks[0], 40);
    expect(q.spoiled).toBe(false);
    expect(q.degraded).toBe(false);
    expect(q.aged).toBe(true);
    expect(q.aging.stage).toBe("老窖");
    expect(q.aging.qualitySteps).toBe(2);

    // 起坛产物带 perishable: false 与 aging，且品阶跃升
    const got = harvestTank({ ...state, varTree: vt }, "tk_aged", 40);
    expect(got.spoiled).toBe(false);
    expect(got.item.perishable).toBe(false);
    expect(got.item.aging.stage).toBe("老窖");
    expect(got.item.quality).toBe("蓝"); // 溪边青稞米酒原白品 +2 档 → 蓝品

    const settled = settleCellarUp({ ...state, varTree: vt }, { tankId: "tk_aged" });
    const inv = settled.changes.inv([]);
    expect(inv[0].name).toBe("溪边青稞米酒");
    expect(inv[0].perishable).toBe(false);
  });
});

describe("仅黑暗料理与沤肥照旧", () => {
  it("黑暗料理与馊料/沤肥物件永不被 perishable: false 豁免", () => {
    const dark = { name: "无名黑暗料理", category: "food", darkDish: true, tags: ["食品", "菜肴"], perishable: false };
    const spoiled = { name: "馊菜叶", tags: ["食材", "菜", "馊料"], spoiled: true, perishable: false };
    const acidWine = { name: "酸败酒", tags: ["酒"], perishable: false };

    for (const it of [dark, spoiled, acidWine]) {
      expect(isDarkOrCompostItem(it)).toBe(true);
      expect(isPreservedItem(it, { perishable: false })).toBe(false);
      expect(isPerishableItem(it, { perishable: false })).toBe(true);
      expect(agingKindOf({ ...it, agingKind: "坛藏" })).toBeNull();
    }
    expect(preserveItem(dark)).toBe(dark);
    expect(preserveDishEntry(dark)).toBe(dark);
    expect(freshnessOf(spoiled, 0, 0, { perishable: false })).toEqual({ state: "馊了", daysLeft: 0 });
  });

  it("沤肥照旧：馊料可在溪边小屋沤肥并触发菜畦异变翻倍，永久保鲜食材不能误沤", () => {
    const spoiledItem = { name: "馊掉的松茸", tags: ["食材", "菜", "馊料"], spoiled: true };
    const preservedItem = meat({ perishable: false });
    const state = {
      room: { name: "溪边小屋" },
      inv: [preservedItem, spoiledItem],
      time: 10 * 24,
      varTree: { 世界: {} },
    };

    // 永久保鲜食材拒绝沤肥
    expect(compostSpoiled(state, 0)).toBeNull();

    // 馊料照旧沤肥入账并使异变率翻倍
    const res = compostSpoiled(state, 1);
    expect(res).toBeTruthy();
    const vt = res.changes.varTree(state.varTree);
    expect(compostLedgerOf(vt).batches).toBe(1);
    const roll = rollGardenHarvest(vt, () => 0.15);
    expect(roll.chance).toBeCloseTo(0.2);
    expect(roll.star).toBe(true);
    expect(roll.compostConsumed).toBe(true);
  });

  it("黑暗料理下锅判词照旧：馊料过半仍判黑暗料理，永久保鲜食材不触发馊料判词", () => {
    const spoiledItem = { name: "臭肉", tags: ["食材", "肉"], spoiled: true };
    expect(spoiledCountOf([spoiledItem], 0)).toBe(1);
    expect(isDeliberateDarkCook([spoiledItem], 0)).toBe(true);

    const darkVerdict = judgeFreestyleCook({
      special: { 体魄: 5, 身法: 5, 根骨: 5, 悟性: 5 },
      techniqueId: "炖",
      items: [spoiledItem],
      day: 0,
    });
    expect(darkVerdict.tier).toBe("黑暗料理");
    expect(darkVerdict.reasons).toContain("馊料过半");
    expect(darkVerdict.deliberateDark).toBe(true);

    const cleanVerdict = judgeFreestyleCook({
      special: { 体魄: 5, 身法: 5, 根骨: 5, 悟性: 5 },
      techniqueId: "炖",
      items: [meat({ bornDay: 0, perishable: false })],
      day: 999,
    });
    expect(cleanVerdict.tier).not.toBe("黑暗料理");
    expect(cleanVerdict.deliberateDark).toBe(false);
  });
});
