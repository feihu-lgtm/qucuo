// COOK-10 八域常驻风物食材（ING-001 ~ ING-100）自动化验收守卫：
// 100 条分域数量、与既有 70 种零重名（合计 170）、七区标签/品阶/保鲜期/产地/商铺分布全校验。
import { describe, expect, it } from "vitest";
import { CATALOG_INDEX, INGREDIENT_GOODS_1, INGREDIENT_GOODS_2, makeNamedItem } from "../../domain/data/items/catalog.js";
import { ITEM_DISTRIBUTION } from "../../domain/data/items/distribution.js";
import { POUCH_ZONES, freshnessOf, pouchZoneOf, shelfDaysOf } from "../../domain/rules/economy/pouch.js";
import { INGREDIENT_ORIGIN } from "../../domain/rules/economy/terroirResonance.js";
import { ingredientCatalog } from "../../store/culinaryCompendiumView.js";

const EXPECTED_REGION_COUNTS = {
  YUN: 12, GUI: 13, CHU: 13, DIA: 13,
  ZAN: 12, MEN: 12, KAN: 12, XIY: 13,
};
const VALID_QUALITIES = new Set(["白", "绿", "蓝", "紫"]);
const VALID_REGIONS = new Set(["村镇", "市镇", "官城", "宗教", "门派", "山野", "异域"]);
const REGION_CODES = Object.keys(EXPECTED_REGION_COUNTS);

describe("COOK-10 八域常驻风物食材（ingredients-2.js）", () => {
  it("严格收录 100 条八域食材，各域数量精确匹配设计稿", () => {
    expect(INGREDIENT_GOODS_2).toHaveLength(100);
    const counts = Object.fromEntries(REGION_CODES.map((c) => [c, 0]));
    for (const item of INGREDIENT_GOODS_2) {
      const reg = (item.tags || []).find((t) => REGION_CODES.includes(t));
      expect(reg, `${item.name} 缺少八域代码标签`).toBeTruthy();
      counts[reg] += 1;
    }
    expect(counts).toEqual(EXPECTED_REGION_COUNTS);
  });

  it("与既有食材零重名，风物录常驻食材总数由 70 扩展至 170", () => {
    const oldNames = new Set(INGREDIENT_GOODS_1.map((i) => i.name));
    const newNames = new Set();
    for (const item of INGREDIENT_GOODS_2) {
      expect(oldNames.has(item.name), `与 ingredients-1 重名: ${item.name}`).toBe(false);
      expect(newNames.has(item.name), `ingredients-2 内部重名: ${item.name}`).toBe(false);
      newNames.add(item.name);
      expect(CATALOG_INDEX[item.name], `未入 CATALOG_INDEX: ${item.name}`).toBeTruthy();
    }
    expect(ingredientCatalog()).toHaveLength(170);
  });

  it("品阶、七区食材袋归属、保鲜期（含不坏与自定义天数）与基准价全合规", () => {
    for (const item of INGREDIENT_GOODS_2) {
      expect(item.category).toBe("misc");
      expect(VALID_QUALITIES.has(item.quality), `${item.name} 非法品阶: ${item.quality}`).toBe(true);
      expect(Number.isInteger(item.basePrice) && item.basePrice > 0, `${item.name} 非法基准价`).toBe(true);
      expect(typeof item.desc === "string" && item.desc.length > 0, `${item.name} 缺少描述`).toBe(true);

      const zone = pouchZoneOf(item);
      expect(POUCH_ZONES, `${item.name} 分区非法: ${zone}`).toContain(zone);
      // 纯字符串口径也能正确归袋
      expect(pouchZoneOf(item.name)).toBe(zone);

      const inst = makeNamedItem(item.name);
      expect(inst).toBeTruthy();
      if (item.freshnessDays === null) {
        expect(shelfDaysOf(inst), `${item.name} 应为不坏`).toBeNull();
        expect(freshnessOf({ ...inst, bornDay: 0 }, 999).state).toBe("不坏");
      } else {
        expect(Number.isInteger(item.freshnessDays) && item.freshnessDays > 0).toBe(true);
        expect(shelfDaysOf(inst), `${item.name} 保鲜天数不一致`).toBe(item.freshnessDays);
        expect(freshnessOf({ ...inst, bornDay: 10 }, 10 + item.freshnessDays - 1).state).toBe("新鲜");
        expect(freshnessOf({ ...inst, bornDay: 10 }, 10 + item.freshnessDays).state).toBe("不新鲜");
        expect(freshnessOf({ ...inst, bornDay: 10 }, 10 + item.freshnessDays * 2).state).toBe("馊了");
      }
    }
  });

  it("全部 100 条食材已登记风物录产地与商铺分布，调料均进香料铺", () => {
    for (const item of INGREDIENT_GOODS_2) {
      expect(typeof INGREDIENT_ORIGIN[item.name] === "string" && INGREDIENT_ORIGIN[item.name].length > 0, `缺少产地: ${item.name}`).toBe(true);
      const dist = ITEM_DISTRIBUTION[item.name];
      expect(dist, `缺少商铺分布: ${item.name}`).toBeTruthy();
      expect(Array.isArray(dist.regions) && dist.regions.length > 0, `${item.name} regions 为空`).toBe(true);
      for (const r of dist.regions) expect(VALID_REGIONS.has(r), `${item.name} 非法地域: ${r}`).toBe(true);
      expect(Array.isArray(dist.shopTypes) && dist.shopTypes.length > 0, `${item.name} shopTypes 为空`).toBe(true);
      if (pouchZoneOf(item) === "调料") {
        expect(dist.shopTypes, `调料 ${item.name} 未进香料铺`).toContain("香料");
      }
    }
  });
});
