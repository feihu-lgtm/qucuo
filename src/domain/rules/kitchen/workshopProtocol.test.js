// 起灶统一 W1-G：自由下料契合、酒窖18方加成整合、确定性定星与AI动态起名定星协议单测
import { describe, expect, it } from "vitest";
import { CELLAR_RECIPES, DISTILLER_ITEM } from "./cellarBrewing.js";
import {
  CELLAR_RECIPE_BONUS,
  STAR_THRESHOLDS,
  STAR_TO_QUALITY,
  WORKSHOP_NAMING_PROTOCOL_VERSION,
  buildAiNamingProtocolRequest,
  computeWorkshopScore,
  evaluateMaterialFit,
  fallbackProductName,
  matchCellarRecipeBonus,
  parseAiNamingProtocolResponse,
  starRatingOfScore,
} from "./workshopProtocol.js";

describe("自由下料契合度 evaluateMaterialFit", () => {
  it("对口分区与关键词命中越高、契合分越高，空料返回 0", () => {
    expect(evaluateMaterialFit("eaves_cured_pork", []).fitScore).toBe(0);
    const good = evaluateMaterialFit("eaves_cured_pork", [
      { name: "藏香猪五花", quality: "绿" },
      { name: "贡措海盐", quality: "蓝" },
      { name: "熊山花椒", quality: "绿" },
    ]);
    const mismatch = evaluateMaterialFit("eaves_cured_pork", [
      { name: "冰粉籽", quality: "白" },
    ]);
    expect(good.zoneHits).toBe(3);
    expect(good.keywordHits).toBe(3);
    expect(good.fitScore).toBeGreaterThan(mismatch.fitScore);
  });

  it("奇珍（★）加分，不新鲜与馊了原料确定性扣分", () => {
    const fresh = evaluateMaterialFit("garden_compost_mutant", [
      { name: "惊蛰头茬野韭★", quality: "蓝", tags: ["食材", "菜"], bornDay: 10 },
      { name: "熊山松茸", quality: "白", tags: ["食材", "菜"], bornDay: 10 },
    ], { day: 11 });
    const spoiled = evaluateMaterialFit("garden_compost_mutant", [
      { name: "惊蛰头茬野韭★", quality: "蓝", tags: ["食材", "菜"], bornDay: 1 },
      { name: "熊山松茸", quality: "白", tags: ["食材", "菜"], bornDay: 1 },
    ], { day: 20 });
    expect(fresh.rareCount).toBe(1);
    expect(spoiled.spoiledCount).toBeGreaterThanOrEqual(1);
    expect(fresh.fitScore).toBeGreaterThan(spoiled.fitScore);
  });
});

describe("酒窖 18 方（含中原新曲）加成整合 matchCellarRecipeBonus", () => {
  it("CELLAR_RECIPES 全量可命中：本酿无需蒸馏器，蒸馏系须持有蒸馏器", () => {
    expect(CELLAR_RECIPES.length).toBeGreaterThanOrEqual(18);
    for (const r of CELLAR_RECIPES) {
      const craftId = r.distilled
        ? (r.family === "药酒" ? "cellar_medicinal_wine" : "cellar_distilled_baijiu")
        : "cellar_rice_wine";
      const withDistiller = { inv: [{ name: DISTILLER_ITEM }] };
      const noDistiller = { inv: [] };

      const hit = matchCellarRecipeBonus(craftId, [r.base, r.qu], withDistiller);
      expect(hit, r.id).not.toBeNull();
      expect(hit.canonicalResult).toBeTruthy();
      expect(hit.scoreBonus).toBeGreaterThanOrEqual(CELLAR_RECIPE_BONUS.scoreBonus);
      expect(hit.starFloor).toBe(CELLAR_RECIPE_BONUS.starFloor);
      expect(hit.exactClassic).toBe(true);

      if (r.distilled) {
        // 无蒸馏器时不可命中蒸馏系配方
        const without = matchCellarRecipeBonus(craftId, [r.base, r.qu], noDistiller);
        expect(without?.distilled).not.toBe(true);
      }
    }
  });

  it("古方基底+曲再加自由辅料时保留古方加成并叠加 adjunctBonus", () => {
    const pure = matchCellarRecipeBonus("cellar_rice_wine", ["蜀南大米", "甜酒曲"], { inv: [] });
    const withAdj = matchCellarRecipeBonus("cellar_rice_wine", ["蜀南大米", "甜酒曲", "雪山野蜂蜜", "玫瑰花酱"], { inv: [] });
    expect(pure.exactClassic).toBe(true);
    expect(withAdj.exactClassic).toBe(false);
    expect(withAdj.adjuncts).toEqual(["雪山野蜂蜜", "玫瑰花酱"]);
    expect(withAdj.scoreBonus).toBe(pure.scoreBonus + CELLAR_RECIPE_BONUS.adjunctScoreCap);
  });

  it("非酒窖工坊不触发酒窖古方加成", () => {
    expect(matchCellarRecipeBonus("garden_grain", ["蜀南大米", "甜酒曲"], { inv: [] })).toBeNull();
  });
});

describe("确定性定分、定星与 AI 动态起名定星协议", () => {
  it("星级阈值单调递减覆盖 0–100，映射白绿蓝紫红五品", () => {
    expect(STAR_THRESHOLDS).toHaveLength(5);
    expect(starRatingOfScore(95)).toBe(5);
    expect(starRatingOfScore(82)).toBe(4);
    expect(starRatingOfScore(66)).toBe(3);
    expect(starRatingOfScore(50)).toBe(2);
    expect(starRatingOfScore(20)).toBe(1);
    expect(STAR_TO_QUALITY[5]).toBe("红");
    expect(STAR_TO_QUALITY[1]).toBe("白");
  });

  it("酒窖古方保底至少 3 星，minStars 不低于 starFloor", () => {
    const cellarMatch = matchCellarRecipeBonus("cellar_rice_wine", ["蜀南大米", "甜酒曲"], { inv: [] });
    const card = computeWorkshopScore({
      craft: "cellar_rice_wine",
      fitScore: 20,
      neigong: 0,
      rhythmHits: 0,
      cellarMatch,
    });
    expect(card.baseStars).toBeGreaterThanOrEqual(3);
    expect(card.minStars).toBeGreaterThanOrEqual(3);
    expect(card.maxStars).toBeLessThanOrEqual(5);
  });

  it("fallbackProductName 精确古方直用原名，自由加料与普通工艺确定性拼接", () => {
    const exact = matchCellarRecipeBonus("cellar_rice_wine", ["蜀南大米", "甜酒曲"], { inv: [] });
    expect(fallbackProductName({ craftId: "cellar_rice_wine", materials: ["蜀南大米", "甜酒曲"] }, null, exact)).toBe("糯米甜酒");

    const adj = matchCellarRecipeBonus("cellar_rice_wine", ["蜀南大米", "甜酒曲", "玫瑰花酱"], { inv: [] });
    expect(fallbackProductName({ craftId: "cellar_rice_wine", materials: ["蜀南大米", "甜酒曲", "玫瑰花酱"] }, null, adj)).toContain("糯米甜酒");

    const custom = fallbackProductName({ craftId: "cold_ice_jelly", materials: [{ name: "玫瑰花酱" }] }, null, null);
    expect(custom).toBe("玫瑰花酱手搓冰粉凉糕");
  });

  it("buildAiNamingProtocolRequest 产出完整版本化协议载荷", () => {
    const slot = {
      id: "ws_1",
      workshopId: "coldcellar",
      craftId: "cold_flower_jelly",
      materials: [{ name: "玫瑰花酱", quality: "绿" }, { name: "雪山野蜂蜜", quality: "绿" }],
      beatsDone: 3,
      targetBeats: 3,
      rhythmHits: 2,
      fitScore: 84,
      neigong: 60,
      neigongBoosted: true,
    };
    const req = buildAiNamingProtocolRequest(slot);
    expect(req.protocol).toBe(WORKSHOP_NAMING_PROTOCOL_VERSION);
    expect(req.workshopName).toBe("冷窖乳酪甜品");
    expect(req.craftName).toBe("花露冻膏");
    expect(req.deterministicAnchor.baseStars).toBeGreaterThanOrEqual(3);
    expect(req.constraints.noAgeWording).toBe(true);
    expect(req.constraints.jsonOnly).toBe(true);
  });

  it("parseAiNamingProtocolResponse 支持代码块 JSON、严格钳制越界星级并在畸形时回落", () => {
    const anchor = { baseStars: 3, minStars: 2, maxStars: 4, fallbackName: "玫瑰花露冻膏" };

    // 合法代码块 JSON，但 AI 试图给 5 星（超 maxStars=4）→ 强制钳到 4
    const fenced = "```json\n{\"name\":\"寒泉玫瑰雪冻\",\"stars\":5,\"tastingNote\":\"入口清冽回甘，花香满颊。\",\"flavorTags\":[\"清甜\",\"花香\",\"冰冽\",\"多余\"]}\n```";
    const ok = parseAiNamingProtocolResponse(fenced, anchor);
    expect(ok.ok).toBe(true);
    expect(ok.source).toBe("ai");
    expect(ok.name).toBe("寒泉玫瑰雪冻");
    expect(ok.stars).toBe(4);
    expect(ok.quality).toBe("紫");
    expect(ok.flavorTags).toEqual(["清甜", "花香", "冰冽"]);

    // 畸形文本 → 平滑回落
    const bad = parseAiNamingProtocolResponse("不是JSON", anchor);
    expect(bad.ok).toBe(false);
    expect(bad.source).toBe("fallback");
    expect(bad.name).toBe("玫瑰花露冻膏");
    expect(bad.stars).toBe(3);
    expect(bad.quality).toBe("蓝");

    // 名称过短 → 名称回落，合法星级仍采用
    const shortName = parseAiNamingProtocolResponse({ name: "冻", stars: 2, tastingNote: "微凉" }, anchor);
    expect(shortName.ok).toBe(false);
    expect(shortName.source).toBe("ai");
    expect(shortName.name).toBe("玫瑰花露冻膏");
    expect(shortName.stars).toBe(2);
    expect(shortName.errors).toContain("invalid_name");
  });
});
