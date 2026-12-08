// COOK-10 八域常驻风物食材（ING-001 ~ ING-100）自动化验收守卫：
// 100 条分域数量、与既有 70 种零重名（合计 170）、七区标签/品阶/保鲜期/显式基准价/真实商铺池/荤素判定全校验。
import { describe, expect, it } from "vitest";
import { CATALOG_INDEX, INGREDIENT_GOODS_1, INGREDIENT_GOODS_2, catalogBuyPrice, makeNamedItem } from "../../domain/data/items/catalog.js";
import { ITEM_DISTRIBUTION } from "../../domain/data/items/distribution.js";
import { SHOP_PROFILE, TIER_PROFILE } from "../../domain/data/items/regionMap.js";
import { rollShopStock } from "../../domain/data/shops/qucuoShops.js";
import { priceForQuality } from "../../domain/rules/economy/equipment.js";
import { POUCH_ZONES, freshnessOf, isMeatSeasoning, pouchZoneOf, shelfDaysOf } from "../../domain/rules/economy/pouch.js";
import { INGREDIENT_ORIGIN } from "../../domain/rules/economy/terroirResonance.js";
import { deriveCulinaryProfile, dishTasteFacts, scoreDishForDiner } from "../../domain/rules/kitchen/culinaryProfile.js";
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

  it("显式 basePrice 走共享定价路径：makeNamedItem / catalogBuyPrice / 真实商铺货架价格一致，普通物品保持品阶公式", () => {
    for (const item of INGREDIENT_GOODS_2) {
      expect(catalogBuyPrice(item), `${item.name} catalogBuyPrice`).toBe(item.basePrice);
      const inst = makeNamedItem(item.name);
      expect(inst.buyPrice, `${item.name} buyPrice`).toBe(item.basePrice);
      expect(inst.sellPrice, `${item.name} sellPrice`).toBe(Math.max(1, Math.round(item.basePrice / 2)));
    }
    // 典型回归：绿品拉萨金酥油为 4 两而非通用品阶公式 18 两
    expect(makeNamedItem("拉萨金酥油").buyPrice).toBe(4);
    expect(catalogBuyPrice(CATALOG_INDEX["拉萨金酥油"])).toBe(4);

    // 未设 basePrice 的普通物品仍走通用 priceForQuality 公式
    const honey = CATALOG_INDEX["雪山野蜂蜜"];
    expect(honey.basePrice).toBeUndefined();
    const expectedHoneyPrice = priceForQuality(honey.category, honey.quality).buyPrice;
    expect(catalogBuyPrice(honey)).toBe(expectedHoneyPrice);
    expect(makeNamedItem("雪山野蜂蜜").buyPrice).toBe(expectedHoneyPrice);

    // 经真实 rollShopStock 上架的 COOK-10 食材均以显式 basePrice 标价
    const newNames = new Set(INGREDIENT_GOODS_2.map((i) => i.name));
    let observedOnShelf = 0;
    for (const shopKey of ["永丰粮行", "天都香行", "天下商行", "达磨药堂", "杂货商人"]) {
      for (let day = 0; day < 10; day += 1) {
        const stock = rollShopStock(shopKey, day * 24);
        for (const it of stock?.items || []) {
          if (!newNames.has(it.name)) continue;
          observedOnShelf += 1;
          expect(it.buyPrice, `${shopKey} 货架 ${it.name} 价格偏差`).toBe(CATALOG_INDEX[it.name].basePrice);
        }
      }
    }
    expect(observedOnShelf).toBeGreaterThan(0);
  });

  it("全部 100 条食材已登记风物录产地与商铺分布，且每条至少命中一个真实可售商铺池（含品阶概率 > 0）", () => {
    const shops = Object.entries(SHOP_PROFILE);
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
      const reachableShops = shops.filter(([, prof]) => (
        dist.regions.includes(prof.region)
        && dist.shopTypes.some((st) => prof.shopTypes.includes(st))
        && (TIER_PROFILE[prof.tier]?.[item.quality] || 0) > 0
      ));
      expect(reachableShops.length, `${item.name}（${item.quality}）无法进入任何真实可售商铺池`).toBeGreaterThan(0);
    }
  });

  it("荤油/荤汁调料留在「调料」区但素斋宴判荤犯忌；含动物字的素料不被误判", () => {
    const monk = deriveCulinaryProfile({ name: "僧", faction: "喇嘛庙" });
    for (const name of ["瀚海黑羊尾油", "滇南苦撒汁"]) {
      expect(pouchZoneOf(name), `${name} 应留在调料区`).toBe("调料");
      expect(isMeatSeasoning(name), `${name} 应带荤标`).toBe(true);
      expect(dishTasteFacts({ materials: [name] }).meat, `${name} 应判荤`).toBe(true);
      const res = scoreDishForDiner({ score: 70, materials: [name] }, monk);
      expect(res.offended, `${name} 在素席应犯荤腥忌`).toBe(true);
      expect(res.violations.some((v) => v.includes("荤腥"))).toBe(true);
    }
    // 名称含动物字的素料仍判素
    for (const veg of ["鱼定村野葱油", "鸡枞菌", "景颇鬼鸡料", "熊山松茸"]) {
      expect(dishTasteFacts({ materials: [veg] }).meat, `${veg} 不应被误判为荤`).toBe(false);
    }
  });
});
