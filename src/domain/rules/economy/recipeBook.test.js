// PR-4 菜谱簿：可学菜谱数据合规（用料在食材库、技法有效、不与常备菜谱撞）、配方物品对照、学会状态幂等、
// 配方匹配只认已学会的可学菜谱。
import { describe, expect, it } from "vitest";
import { LEARNABLE_RECIPES, hasLearnedRecipe, learnedRecipesOf, recipeScrollOf, withLearnedRecipe } from "./recipeBook.js";
import { RECIPES, TECHNIQUES, matchRecipe } from "./cooking.js";
import { POUCH_ZONE_BY_NAME } from "../../data/items/ingredients.js";
import { CATALOG_INDEX } from "../../data/items/catalog.js";
import { ITEM_DISTRIBUTION } from "../../data/items/distribution.js";

describe("可学菜谱数据", () => {
  it("15–24 道；用料全在现有食材库、技法有效、至多四味、品阶合法、含狗不理包子", () => {
    expect(LEARNABLE_RECIPES.length).toBeGreaterThanOrEqual(15);
    expect(LEARNABLE_RECIPES.length).toBeLessThanOrEqual(24);
    for (const r of LEARNABLE_RECIPES) {
      for (const m of r.materials) expect(POUCH_ZONE_BY_NAME[m], `${r.name}·${m}`).toBeTruthy();
      expect(TECHNIQUES[r.technique], r.name).toBeTruthy();
      expect(r.materials.length).toBeLessThanOrEqual(4);
      expect(["白", "绿", "蓝", "紫", "橙", "红"]).toContain(r.tier);
      expect(r.hpRestore).toBeGreaterThan(0);
      expect(r.desc.length).toBeGreaterThan(10);
    }
    expect(LEARNABLE_RECIPES.some((r) => r.name === "狗不理包子" && r.scroll === "狗不理包子配方")).toBe(true);
  });
  it("与常备菜谱、彼此之间的「技法 + 用料」组合都不撞；菜名不重", () => {
    const key = (r) => `${r.technique}:${[...new Set(r.materials)].sort().join("|")}`;
    const all = [...RECIPES, ...LEARNABLE_RECIPES];
    expect(new Set(all.map(key)).size).toBe(all.length);
    expect(new Set(all.map((r) => r.name)).size).toBe(all.length);
  });
  it("每件配方物品都在图鉴里（带食谱标签）；除任务掉落的狗不理包子配方外都能在铺子买到", () => {
    for (const r of LEARNABLE_RECIPES) {
      expect(CATALOG_INDEX[r.scroll], r.scroll).toBeTruthy();
      expect(CATALOG_INDEX[r.scroll].tags).toContain("食谱");
      if (r.scroll !== "狗不理包子配方") expect(ITEM_DISTRIBUTION[r.scroll], r.scroll).toBeTruthy();
    }
    expect(ITEM_DISTRIBUTION["狗不理包子配方"]).toBeUndefined();
  });
});

describe("学会状态与配方匹配", () => {
  it("配方物品按名对照（对象或字符串都认）；不在表里的食谱不算", () => {
    expect(recipeScrollOf({ name: "麻婆豆腐配方" }).name).toBe("麻婆豆腐");
    expect(recipeScrollOf("狗不理包子配方").name).toBe("狗不理包子");
    expect(recipeScrollOf({ name: "玉泉秘制食谱", tags: ["食谱"] })).toBeNull();
  });
  it("学会写进 世界.菜谱.learned，幂等；未知菜名不写", () => {
    const vt1 = withLearnedRecipe({}, "麻婆豆腐");
    expect(learnedRecipesOf(vt1)).toEqual(["麻婆豆腐"]);
    expect(withLearnedRecipe(vt1, "麻婆豆腐")).toBe(vt1);
    expect(withLearnedRecipe(vt1, "不存在的菜")).toBe(vt1);
    expect(hasLearnedRecipe(vt1, "麻婆豆腐")).toBe(true);
  });
  it("matchRecipe：没学会配不上，学会后按真实用料与技法配上；常备菜谱不受影响", () => {
    const mats = ["雅江嫩豆腐", "牦牛腱子肉", "锦官豆瓣酱", "汉源清溪花椒"];
    expect(matchRecipe(mats, "烧")).toBeNull();
    expect(matchRecipe(mats, "烧", ["麻婆豆腐"]).name).toBe("麻婆豆腐");
    expect(matchRecipe(mats, "炒", ["麻婆豆腐"])).toBeNull();
    expect(matchRecipe(["牦牛腱子肉", "贡措海盐"], "炖").name).toBe("牦牛骨汤");
  });
});
