// COOK-11 八域风土菜谱（RCP-001 ~ RCP-200）+ 10 位区域镇店大厨档案 + 80 道大厨亲授解锁锁验收单测
import { describe, expect, it } from "vitest";
import { CATALOG_INDEX, RECIPE_GOODS_1, RECIPE_GOODS_2, makeNamedItem } from "../../domain/data/items/catalog.js";
import { ITEM_DISTRIBUTION } from "../../domain/data/items/distribution.js";
import { SHOP_PROFILE, TIER_PROFILE } from "../../domain/data/items/regionMap.js";
import { rollShopStock } from "../../domain/data/shops/qucuoShops.js";
import { RECIPES, STOVE_SLOT_COUNT, TECHNIQUES, fillRecipeSlots, isRecipeUnlocked, matchRecipe } from "../../domain/rules/economy/cooking.js";
import { cookLedgerOf } from "../../domain/rules/economy/cookArt.js";
import {
  MASTER_CHEFS, MASTER_CHEF_BY_ID, MASTER_CHEF_BY_NAME, REGIONAL_MASTER_CHEFS,
  resolveMasterChef, unlockMasterTeachRecipe,
} from "../../domain/rules/kitchen/masterChefs.js";
import { npcDailyStock, parseBuyRequest, planVerbalPurchase } from "../../domain/rules/npc/npcShop.js";
import { isPickableCarryItem } from "../../ui/screens/cards/CarryPicker.jsx";
import { consumeItem } from "../../features/items/logic.js";
import { ingredientCatalog } from "../../store/culinaryCompendiumView.js";

const REGIONS = ["YUN", "GUI", "CHU", "DIA", "ZAN", "MEN", "KAN", "XIY"];
const REGIONAL_RECIPES = RECIPES.filter((r) => r.id && /^RCP-\d{3}$/.test(r.id) && REGIONS.includes(r.region));

describe("COOK-11 八域风土菜谱全集（recipes-2.js）", () => {
  it("8 区严格各 25 道（合计 200 道），每区 15 常规 + 10 大厨亲授（120 常规 + 80 亲授）", () => {
    expect(REGIONAL_RECIPES).toHaveLength(200);
    expect(RECIPE_GOODS_2).toHaveLength(400); // 200 成菜 + 200 配方卷轴
    for (const reg of REGIONS) {
      const list = REGIONAL_RECIPES.filter((r) => r.region === reg);
      expect(list, `${reg} 总数`).toHaveLength(25);
      expect(list.filter((r) => r.unlockType === "normal"), `${reg} 常规数`).toHaveLength(15);
      expect(list.filter((r) => r.unlockType === "master_teach"), `${reg} 亲授数`).toHaveLength(10);
    }
    expect(REGIONAL_RECIPES.filter((r) => r.unlockType === "normal")).toHaveLength(120);
    expect(REGIONAL_RECIPES.filter((r) => r.unlockType === "master_teach")).toHaveLength(80);
  });

  it("与既有 recipes-1.js、基础菜谱及全仓名录零重名；全部 200 道用料均命中 170 常驻食材库", () => {
    const legacyNames = new Set(RECIPE_GOODS_1.map((i) => i.name));
    const allRecipeNames = new Set(RECIPES.map((r) => r.name));
    expect(allRecipeNames.size).toBe(RECIPES.length);

    const permanentIngs = new Set(ingredientCatalog().map((i) => i.name));
    expect(permanentIngs.size).toBe(220);

    for (const r of REGIONAL_RECIPES) {
      expect(legacyNames.has(r.name), `成菜与 recipes-1 重名: ${r.name}`).toBe(false);
      expect(legacyNames.has(r.scrollName), `卷轴与 recipes-1 重名: ${r.scrollName}`).toBe(false);
      expect(CATALOG_INDEX[r.name], `成菜未入名录: ${r.name}`).toBeTruthy();
      expect(CATALOG_INDEX[r.scrollName], `卷轴未入名录: ${r.scrollName}`).toBeTruthy();
      expect(TECHNIQUES[r.technique], `非法技法: ${r.name}/${r.technique}`).toBeTruthy();
      expect(Array.isArray(r.materials) && r.materials.length >= 2, `${r.name} 用料不足`).toBe(true);
      for (const m of r.materials) {
        expect(permanentIngs.has(m), `${r.id} ${r.name} 未知食材: ${m}`).toBe(true);
      }
    }
  });

  it("10 位区域镇店大厨档案齐备（全图 29 位授艺大厨），全部 80 道 master_teach 绑定有效 masterId", () => {
    expect(REGIONAL_MASTER_CHEFS).toHaveLength(10);
    expect(MASTER_CHEFS).toHaveLength(36);
    const expectedTen = ["花解语", "段玉勺", "龙阿婆", "沈盐翁", "蓝蛊婆", "玉罕", "洛桑丹巴", "罗布僧", "乌云娜", "古丽娜"];
    for (const n of expectedTen) {
      const chef = MASTER_CHEF_BY_NAME[n];
      expect(chef, `缺少区域大厨: ${n}`).toBeTruthy();
      expect(MASTER_CHEF_BY_ID[chef.id]).toBe(chef);
      expect(chef.culinary?.flavors?.length, `${n} culinary.flavors`).toBeGreaterThan(0);
      expect(chef.culinary?.techniques?.length, `${n} culinary.techniques`).toBeGreaterThan(0);
    }

    const masterRecipes = REGIONAL_RECIPES.filter((r) => r.unlockType === "master_teach");
    expect(masterRecipes).toHaveLength(80);
    for (const r of masterRecipes) {
      expect(r.masterId, `${r.id} 缺少 masterId`).toBeTruthy();
      const master = resolveMasterChef(r.masterId);
      expect(master, `${r.id} 无效 masterId: ${r.masterId}`).toBeTruthy();
      expect(master.culinary, `${r.id} 大厨缺 culinary 档案`).toBeTruthy();
      if (r.coMasterId) {
        expect(resolveMasterChef(r.coMasterId), `${r.id} 无效 coMasterId: ${r.coMasterId}`).toBeTruthy();
      }
      expect(typeof r.unlockCond === "string" && r.unlockCond.length > 0, `${r.id} 缺少 unlockCond`).toBe(true);
    }
  });

  it("80 道大厨亲授菜谱与卷轴严禁进入普通杂货/NPC 随机池（noShopRandom: true）", () => {
    const masterRecipes = REGIONAL_RECIPES.filter((r) => r.unlockType === "master_teach");
    const forbidden = new Set();
    for (const r of masterRecipes) {
      expect(r.noShopRandom, `${r.id} 缺少 noShopRandom`).toBe(true);
      expect(CATALOG_INDEX[r.name].noShopRandom, `成菜 ${r.name} 缺少 noShopRandom`).toBe(true);
      expect(CATALOG_INDEX[r.scrollName].noShopRandom, `卷轴 ${r.scrollName} 缺少 noShopRandom`).toBe(true);
      expect(ITEM_DISTRIBUTION[r.name], `亲授成菜不应入分布表: ${r.name}`).toBeUndefined();
      expect(ITEM_DISTRIBUTION[r.scrollName], `亲授卷轴不应入分布表: ${r.scrollName}`).toBeUndefined();
      forbidden.add(r.name);
      forbidden.add(r.scrollName);
    }
    // 真实商铺货架与游方货郎随机池绝不刷出任何亲授菜谱/卷轴
    for (const shopKey of Object.keys(SHOP_PROFILE)) {
      for (let day = 0; day < 8; day += 1) {
        const stock = rollShopStock(shopKey, day * 24);
        for (const it of stock?.items || []) {
          expect(forbidden.has(it.name), `${shopKey} 刷出亲授菜谱: ${it.name}`).toBe(false);
        }
      }
    }
    const peddler = { id: "p_cook11", name: "测试货郎", title: "货郎", levelCap: 6 };
    for (const district of ["鱼定村", "天都镇", "锦官城", "喇嘛庙", "大草甸", "打箭炉", "焚风渡"]) {
      const shelf = npcDailyStock(peddler, { district, day: 3 });
      for (const it of shelf) {
        expect(forbidden.has(it.name), `${district} 货郎刷出亲授菜谱: ${it.name}`).toBe(false);
      }
    }
  });

  it("120 道常规菜谱卷轴全部进入真实可售商铺池，且可经背包「使用」真实解锁到烹饪栏", () => {
    const shops = Object.entries(SHOP_PROFILE);
    const normalRecipes = REGIONAL_RECIPES.filter((r) => r.unlockType === "normal");
    expect(normalRecipes).toHaveLength(120);

    for (const r of normalRecipes) {
      const dist = ITEM_DISTRIBUTION[r.scrollName];
      expect(dist, `常规卷轴未入分布表: ${r.scrollName}`).toBeTruthy();
      const reachable = shops.filter(([, prof]) => (
        dist.regions.includes(prof.region)
        && dist.shopTypes.some((st) => prof.shopTypes.includes(st))
        && (TIER_PROFILE[prof.tier]?.[r.quality] || 0) > 0
      ));
      expect(reachable.length, `${r.scrollName}（${r.quality}）无法命中真实可售商铺`).toBeGreaterThan(0);
    }

    // 抽样测试多区常规卷轴经背包 consumeItem 研读解锁 + matchRecipe 命中 + 重复研读幂等
    for (const sample of [normalRecipes[0], normalRecipes[30], normalRecipes[75], normalRecipes[119]]) {
      const scroll = makeNamedItem(sample.scrollName);
      expect(scroll).toBeTruthy();
      const state = { inv: [scroll], time: 10, varTree: { 世界: { 威望: 0 } } };
      expect(matchRecipe(sample.materials, sample.technique, [])).toBeNull();

      const res = consumeItem(state, scroll);
      expect(res.changes?.varTree).toBeTypeOf("function");
      const nextVt = res.changes.varTree(state.varTree);
      const unlocked = cookLedgerOf({ varTree: nextVt }).unlockedRecipes;
      expect(unlocked).toContain(sample.name);
      expect(isRecipeUnlocked(sample, unlocked)).toBe(true);
      expect(matchRecipe(sample.materials, sample.technique, unlocked)?.name).toBe(sample.name);

      // 重复研读不再消耗
      const again = consumeItem({ ...state, varTree: nextVt }, scroll);
      expect(again.changes).toBeUndefined();
    }
  });

  it("unlockMasterTeachRecipe 大厨亲授解锁校验：对人解锁、错人/非常规拒授、重复授艺幂等", () => {
    const target = REGIONAL_RECIPES.find((r) => r.id === "RCP-016"); // 花解语亲授·汽锅鸡（天麻版）
    const joint = REGIONAL_RECIPES.find((r) => r.id === "RCP-200");  // 阿卜杜 + 古丽娜联名
    const normal = REGIONAL_RECIPES.find((r) => r.id === "RCP-001");
    const baseState = { varTree: { 世界: { 威望: 0 } } };

    // 非常规/错人拒授
    expect(unlockMasterTeachRecipe(baseState, normal.id, "hua_jieyu").ok).toBe(false);
    expect(unlockMasterTeachRecipe(baseState, target.id, "duan_yushao").ok).toBe(false);
    expect(unlockMasterTeachRecipe(baseState, target.id, "unknown_chef").ok).toBe(false);

    // 正确大厨亲授成功入账
    const res = unlockMasterTeachRecipe(baseState, target.id, "hua_jieyu");
    expect(res.ok).toBe(true);
    expect(res.alreadyKnown).toBe(false);
    const nextVt = res.changes.varTree(baseState.varTree);
    const unlocked = cookLedgerOf({ varTree: nextVt }).unlockedRecipes;
    expect(unlocked).toContain(target.name);
    expect(matchRecipe(target.materials, target.technique, unlocked)?.name).toBe(target.name);

    // 幂等重复调用
    const dup = unlockMasterTeachRecipe({ varTree: nextVt }, target.id, "花解语");
    expect(dup.ok).toBe(true);
    expect(dup.alreadyKnown).toBe(true);
    expect(dup.changes).toBeUndefined();

    // 联名菜谱副大厨（coMasterId）同样可授
    const jointRes = unlockMasterTeachRecipe(baseState, joint.id, joint.coMasterId);
    expect(jointRes.ok).toBe(true);
    expect(cookLedgerOf({ varTree: jointRes.changes.varTree(baseState.varTree) }).unlockedRecipes).toContain(joint.name);
  });

  it("Devin Review 追修 #1：开局行囊 CarryPicker 过滤全部 80 道大厨亲授菜谱与卷轴", () => {
    const masterRecipes = REGIONAL_RECIPES.filter((r) => r.unlockType === "master_teach");
    for (const r of masterRecipes) {
      expect(isPickableCarryItem(CATALOG_INDEX[r.name]), `成菜 ${r.name} 应被过滤`).toBe(false);
      expect(isPickableCarryItem(CATALOG_INDEX[r.scrollName]), `卷轴 ${r.scrollName} 应被过滤`).toBe(false);
    }
    expect(isPickableCarryItem(CATALOG_INDEX["经典过桥米线配方"])).toBe(true);
  });

  it("Devin Review 追修 #2：灶台 5 格槽位支持全部 5 食材大宴菜谱装槽与 matchRecipe 命中", () => {
    expect(STOVE_SLOT_COUNT).toBe(5);
    const fiveMatRecipes = REGIONAL_RECIPES.filter((r) => r.materials.length === 5);
    expect(fiveMatRecipes.length).toBeGreaterThanOrEqual(14);
    for (const r of fiveMatRecipes) {
      const mats = r.materials.map((name) => ({ name, count: 1 }));
      const { slots, missing } = fillRecipeSlots(r, mats, STOVE_SLOT_COUNT);
      expect(missing, `${r.id} ${r.name} 不应缺料`).toEqual([]);
      expect(slots.filter(Boolean)).toHaveLength(5);
      expect(matchRecipe(slots.filter(Boolean), r.technique, [r.name])?.name).toBe(r.name);
    }
  });

  it("Devin Review 追修 #3：rollShopStock 按日洗牌轮换，全部 120 份常规卷轴均可在真实货架刷出", () => {
    const normalScrolls = new Set(REGIONAL_RECIPES.filter((r) => r.unlockType === "normal").map((r) => r.scrollName));
    const seen = new Set();
    const shopKeys = Object.keys(SHOP_PROFILE);
    for (let day = 0; day < 240 && seen.size < normalScrolls.size; day += 1) {
      for (const shopKey of shopKeys) {
        const stock = rollShopStock(shopKey, day * 24);
        for (const it of stock?.items || []) {
          if (normalScrolls.has(it.name)) seen.add(it.name);
        }
      }
    }
    const missed = [...normalScrolls].filter((n) => !seen.has(n));
    expect(missed, `未刷出的常规卷轴: ${missed.join("、")}`).toEqual([]);
  });

  it("Devin Review 追修 #4：parseBuyRequest 与 planVerbalPurchase 正确识别带中文括号的在售卷轴", () => {
    expect(parseBuyRequest("买一份夫妻肺片（牛腱版）配方")).toEqual({ want: "夫妻肺片（牛腱版）配方", qty: 1 });
    expect(parseBuyRequest("给我来两份夫妻肺片（牛腱版）配方吧")).toEqual({ want: "夫妻肺片（牛腱版）配方", qty: 2 });
    const shelf = [
      { ...makeNamedItem("夫妻肺片（牛腱版）配方"), buyPrice: 18, qty: 2 },
    ];
    const deal = planVerbalPurchase(shelf, "买一份夫妻肺片（牛腱版）配方", 100);
    expect(deal.status).toBe("deal");
    expect(deal.item.name).toBe("夫妻肺片（牛腱版）配方");
  });
});
