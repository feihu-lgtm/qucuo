// COOK-14 中原扩展篇专项验收：
// 1) 50 种中原风物食材（ING-101~150）+ 风物录 170→220 + 五脉产地筛选 + 显式定价与商铺分布
// 2) 80 道中原名菜（RCP-201~280，48 常规 + 32 大厨亲授）+ 7 位中原宗师大厨 + 亲授不进随机池与开局行囊
// 3) 10 门中原厨艺功法（ART-51~60，全图合计 60 门）+ 零非法状态字段 + 上限钳制
// 4) 12 个中原厨艺任务（QST-037~048）+ 奖励/前置/真实据点灶房合法性校验
import { describe, expect, it } from "vitest";
import {
  CATALOG_INDEX, INGREDIENT_GOODS_1, INGREDIENT_GOODS_2, INGREDIENT_GOODS_ZHONGYUAN,
  RECIPE_GOODS_ZHONGYUAN, catalogBuyPrice, makeNamedItem,
} from "../domain/data/items/catalog.js";
import { ITEM_DISTRIBUTION } from "../domain/data/items/distribution.js";
import { SHOP_PROFILE } from "../domain/data/items/regionMap.js";
import { rollShopStock } from "../domain/data/shops/qucuoShops.js";
import { INGREDIENT_ORIGIN } from "../domain/rules/economy/terroirResonance.js";
import { pouchZoneOf, shelfDaysOf } from "../domain/rules/economy/pouch.js";
import {
  INGREDIENT_LORE, RECIPES, STOVE_SLOT_COUNT, fillRecipeSlots, matchRecipe,
} from "../domain/rules/economy/cooking.js";
import {
  MASTER_CHEFS, ZHONGYUAN_MASTER_CHEFS, resolveMasterChef, unlockMasterTeachRecipe,
} from "../domain/rules/kitchen/masterChefs.js";
import { isPickableCarryItem } from "../ui/screens/cards/CarryPicker.jsx";
import { ingredientCatalog, culinaryCompendiumView } from "../store/culinaryCompendiumView.js";
import { ZHONGYUAN_CULINARY_MANUALS } from "../content/teachableSkill/culinaryArtsZhongyuan.js";
import {
  ALL_CULINARY_MANUALS, COMBAT_MOD_KEYS, COOK_MOD_KEYS, LEGAL_MANUAL_STATUSES, MOD_CAPS,
  aggregateCulinaryArtCombatMods, aggregateCulinaryArtCookMods, learnCulinaryArt,
} from "../domain/rules/kitchen/culinaryManuals.js";
import { culinaryManualView } from "../store/culinaryManualView.js";
import { DIM_KEYS, ART_KEYS } from "../domain/rules/combat/martialDims.js";
import { STATUS_EFFECTS } from "../domain/rules/combat/statusEffects.js";
import { POT_DAILY_CAP } from "../domain/rules/economy/cookArt.js";
import { NETWORK_DAILY_CAP } from "../domain/rules/kitchen/foodNetwork.js";
import { ZHONGYUAN_CULINARY_QUESTS } from "../content/quest/culinaryQuestsZhongyuan.js";
import { loadDefaultContent } from "../domain/rules/content/loadDefaultContent.js";
import { getContent } from "../domain/rules/content/registry.js";

loadDefaultContent();

const ZY_ORIGINS = ["汴梁豫地", "齐鲁胶东", "淮扬江南", "关中秦晋", "岭南楚湘"];
const ZY_RECIPE_REGIONS = ["LU", "HUAIYANG", "YUQIN", "LINGNAN"];
const ZY_RECIPES = RECIPES.filter((r) => r.id && /^RCP-2\d\d$/.test(r.id) && r.id !== "RCP-200");

describe("COOK-14 中原风物食材与风物录 220 适配", () => {
  it("50 种中原食材零重名，风物录常驻食材总数严格为 220，五脉产地各 10 种", () => {
    expect(INGREDIENT_GOODS_ZHONGYUAN).toHaveLength(50);
    expect(ingredientCatalog()).toHaveLength(220);
    expect(culinaryCompendiumView({}).ingredients.total).toBe(220);

    // COOK-14 新增 50 食材 + 160 菜谱物品内部及交叉零重名
    const newCook14Names = [...INGREDIENT_GOODS_ZHONGYUAN, ...RECIPE_GOODS_ZHONGYUAN].map((e) => e.name);
    expect(new Set(newCook14Names).size).toBe(210);

    // 与既有食材零重名
    const prevNames = new Set([...INGREDIENT_GOODS_1, ...INGREDIENT_GOODS_2].map((i) => i.name));
    const originCounts = Object.fromEntries(ZY_ORIGINS.map((o) => [o, 0]));
    for (const item of INGREDIENT_GOODS_ZHONGYUAN) {
      expect(prevNames.has(item.name), `与既有食材重名: ${item.name}`).toBe(false);
      expect(CATALOG_INDEX[item.name], `未入名录: ${item.name}`).toBeTruthy();
      expect(pouchZoneOf(item), `未入食材袋七区: ${item.name}`).toBeTruthy();
      expect(INGREDIENT_LORE[item.name], `缺少风物志: ${item.name}`).toBeTruthy();
      const origin = INGREDIENT_ORIGIN[item.name];
      expect(ZY_ORIGINS, `产地非中原五脉: ${item.name}=${origin}`).toContain(origin);
      originCounts[origin] += 1;
      // 显式 basePrice 生效
      expect(catalogBuyPrice(item)).toBe(item.basePrice);
      expect(makeNamedItem(item.name).buyPrice).toBe(item.basePrice);
      // 保鲜期校验
      const shelf = shelfDaysOf(item);
      if (item.freshnessDays === null) expect(shelf, `${item.name} 应不坏`).toBeNull();
      else expect(shelf, `${item.name} 保鲜天数`).toBe(item.freshnessDays);
    }
    for (const o of ZY_ORIGINS) expect(originCounts[o], o).toBe(10);
  });

  it("50 种中原食材全部配置真实可售商铺分布", () => {
    const shops = Object.values(SHOP_PROFILE);
    for (const item of INGREDIENT_GOODS_ZHONGYUAN) {
      const dist = ITEM_DISTRIBUTION[item.name];
      expect(dist, `缺少商铺分布: ${item.name}`).toBeTruthy();
      const matched = shops.some(
        (p) => dist.regions.includes(p.region) && p.shopTypes.some((t) => dist.shopTypes.includes(t)),
      );
      expect(matched, `无真实可售商铺命中: ${item.name}`).toBe(true);
    }
  });
});

describe("COOK-14 中原 80 道名菜与 7 位中原宗师大厨", () => {
  it("80 道中原名菜（四脉各 20 = 48 常规 + 32 亲授），用料全命中 220 常驻食材库", () => {
    expect(ZY_RECIPES).toHaveLength(80);
    expect(RECIPE_GOODS_ZHONGYUAN).toHaveLength(160);
    const permanentIngs = new Set(ingredientCatalog().map((i) => i.name));
    expect(permanentIngs.size).toBe(220);

    for (const reg of ZY_RECIPE_REGIONS) {
      const list = ZY_RECIPES.filter((r) => r.region === reg);
      expect(list, reg).toHaveLength(20);
      expect(list.filter((r) => r.unlockType === "normal")).toHaveLength(12);
      expect(list.filter((r) => r.unlockType === "master_teach")).toHaveLength(8);
    }

    for (const r of ZY_RECIPES) {
      expect(r.materials.length).toBeLessThanOrEqual(STOVE_SLOT_COUNT);
      for (const mat of r.materials) {
        expect(permanentIngs.has(mat), `${r.id} ${r.name} 用料缺失: ${mat}`).toBe(true);
      }
      const filled = fillRecipeSlots(r, r.materials.map((name) => ({ name, count: 1 })));
      expect(filled.missing).toEqual([]);
      expect(matchRecipe(filled.slots, r.technique, [r.name])?.name).toBe(r.name);
    }
  });

  it("32 道大厨亲授严禁进杂货随机池与开局行囊，48 道常规卷轴全进真实商铺", () => {
    const masterRecipes = ZY_RECIPES.filter((r) => r.unlockType === "master_teach");
    const normalRecipes = ZY_RECIPES.filter((r) => r.unlockType === "normal");
    expect(masterRecipes).toHaveLength(32);
    expect(normalRecipes).toHaveLength(48);

    for (const r of masterRecipes) {
      expect(r.noShopRandom, r.id).toBe(true);
      expect(ITEM_DISTRIBUTION[r.name]).toBeUndefined();
      expect(ITEM_DISTRIBUTION[r.scrollName]).toBeUndefined();
      expect(isPickableCarryItem(CATALOG_INDEX[r.name]), r.name).toBe(false);
      expect(isPickableCarryItem(CATALOG_INDEX[r.scrollName]), r.scrollName).toBe(false);
    }

    const shops = Object.entries(SHOP_PROFILE);
    for (const r of normalRecipes) {
      const dist = ITEM_DISTRIBUTION[r.scrollName];
      expect(dist, `常规卷轴缺分布: ${r.scrollName}`).toBeTruthy();
      expect(isPickableCarryItem(CATALOG_INDEX[r.scrollName]), r.scrollName).toBe(true);
      const hasShop = shops.some(([, p]) => dist.regions.includes(p.region) && p.shopTypes.some((t) => dist.shopTypes.includes(t)));
      expect(hasShop, `常规卷轴无真实商铺: ${r.scrollName}`).toBe(true);
    }

    // 抽检 rollShopStock 绝不刷出任何亲授卷轴
    const masterNames = new Set(masterRecipes.flatMap((r) => [r.name, r.scrollName]));
    for (const [shopKey] of shops.slice(0, 6)) {
      const stock = rollShopStock(shopKey, 7)?.items || [];
      for (const it of stock) {
        expect(masterNames.has(it.name), `商店误刷出亲授菜谱: ${shopKey} -> ${it.name}`).toBe(false);
      }
    }
  });

  it("7 位中原宗师大厨入驻 MASTER_CHEFS（总计 36 位），32 道亲授 masterId 全部有效且支持多师合授", () => {
    expect(ZHONGYUAN_MASTER_CHEFS).toHaveLength(7);
    expect(MASTER_CHEFS).toHaveLength(36);
    for (const name of ["孔德明", "周文渊", "赵九鼎", "秦大勺", "梁广生", "雷烈火", "林海潮"]) {
      expect(resolveMasterChef(name), name).toBeTruthy();
    }
    for (const r of ZY_RECIPES.filter((x) => x.unlockType === "master_teach")) {
      expect(resolveMasterChef(r.masterId), `${r.id} masterId`).toBeTruthy();
      if (r.coMasterId) expect(resolveMasterChef(r.coMasterId), `${r.id} coMasterId`).toBeTruthy();
      for (const cm of r.coMasterIds || []) expect(resolveMasterChef(cm), `${r.id} coMasterIds`).toBeTruthy();
    }
    // 验多师合授（RCP-280 岭南山海百鲜聚宝盆：梁广生 / 林海潮 / 雷烈火）
    const baseState = { varTree: { 世界: { 灶艺: {} } } };
    expect(unlockMasterTeachRecipe(baseState, "RCP-280", "梁广生").ok).toBe(true);
    expect(unlockMasterTeachRecipe(baseState, "RCP-280", "林海潮").ok).toBe(true);
    expect(unlockMasterTeachRecipe(baseState, "RCP-280", "雷烈火").ok).toBe(true);
    expect(unlockMasterTeachRecipe(baseState, "RCP-280", "孔德明").ok).toBe(false);
  });
});

describe("COOK-14 10 门中原厨艺功法（ART-51 ~ ART-60，全图 60 门）", () => {
  it("编号 ART-51..60 连续零重名，全图合计 60 门，零非法战斗状态字段", () => {
    expect(ZHONGYUAN_CULINARY_MANUALS).toHaveLength(10);
    expect(ALL_CULINARY_MANUALS).toHaveLength(60);
    expect(new Set(ALL_CULINARY_MANUALS.map((m) => m.id)).size).toBe(60);
    expect(new Set(ALL_CULINARY_MANUALS.map((m) => m.name)).size).toBe(60);
    expect(ZHONGYUAN_CULINARY_MANUALS.map((m) => m.id)).toEqual(
      Array.from({ length: 10 }, (_, i) => `ART-${51 + i}`),
    );

    for (const m of ZHONGYUAN_CULINARY_MANUALS) {
      expect(["白", "绿", "蓝", "紫", "红"]).toContain(m.quality);
      for (const k of m.links.basic) expect(DIM_KEYS, m.id).toContain(k);
      for (const k of m.links.ext) expect(ART_KEYS, m.id).toContain(k);
      for (const k of Object.keys(m.cookMod)) expect(COOK_MOD_KEYS, `${m.id}.${k}`).toContain(k);
      for (const k of Object.keys(m.combatMod)) expect(COMBAT_MOD_KEYS, `${m.id}.${k}`).toContain(k);
      for (const field of ["statusChance", "statusResist"]) {
        for (const st of Object.keys(m.combatMod[field] || {})) {
          expect(LEGAL_MANUAL_STATUSES).toContain(st);
          expect(Object.keys(STATUS_EFFECTS)).toContain(st);
        }
      }
      expect(getContent("culinaryManual", m.id)?.name).toBe(m.name);
      expect(getContent("teachableSkill", m.id)).toBeUndefined();
    }
  });

  it("学习与汇总兼容全部 60 门，逐项不超过 MOD_CAPS，不突破日潜能 15 与分号 120 上限", () => {
    let vt = { 世界: { 灶艺: {} } };
    for (const m of ALL_CULINARY_MANUALS) {
      const res = learnCulinaryArt(vt, m.id);
      expect(res.learned, m.id).toBe(true);
      vt = res.varTree;
    }
    const view = culinaryManualView({ varTree: vt });
    expect(view.total).toBe(60);
    expect(view.learned).toBe(60);

    const checkCaps = (mods) => {
      for (const [k, v] of Object.entries(mods)) {
        if (typeof v === "object") for (const x of Object.values(v)) expect(x, k).toBeLessThanOrEqual(MOD_CAPS[k]);
        else expect(v, k).toBeLessThanOrEqual(MOD_CAPS[k]);
      }
    };
    checkCaps(aggregateCulinaryArtCookMods(vt));
    checkCaps(aggregateCulinaryArtCombatMods(vt));
    expect(POT_DAILY_CAP).toBe(15);
    expect(NETWORK_DAILY_CAP).toBe(120);
  });
});

describe("COOK-14 12 个中原厨艺任务（QST-037 ~ QST-048）", () => {
  it("12 条任务注册完备，奖励菜谱/功法/大厨与真实据点房间全部有效，无前置环路或非法标题", () => {
    expect(ZHONGYUAN_CULINARY_QUESTS).toHaveLength(12);
    expect(ZHONGYUAN_CULINARY_QUESTS.map((q) => q.questCode)).toEqual(
      Array.from({ length: 12 }, (_, i) => `QST-${String(37 + i).padStart(3, "0")}`),
    );

    const recipeById = new Map(RECIPES.filter((r) => r.id).map((r) => [r.id, r]));
    const manualById = new Map(ALL_CULINARY_MANUALS.map((m) => [m.id, m]));
    const questById = new Map(ZHONGYUAN_CULINARY_QUESTS.map((q) => [q.id, q]));
    const questByCode = new Map(ZHONGYUAN_CULINARY_QUESTS.map((q) => [q.questCode, q]));

    for (const q of ZHONGYUAN_CULINARY_QUESTS) {
      expect(getContent("quest", q.id), q.id).toBeTruthy();
      expect(/^.{1,5}\d+(\.\d+)?(-[A-Za-z])?·/u.test(q.title), `非法编号前缀: ${q.title}`).toBe(false);
      if (q.requiresQuestCompleted) expect(questById.has(q.requiresQuestCompleted), q.id).toBe(true);
      for (const code of q.requiresQuestCodes || []) expect(questByCode.has(code), `${q.id} prereq ${code}`).toBe(true);
      for (const mid of q.masterIds) expect(resolveMasterChef(mid), `${q.id} master ${mid}`).toBeTruthy();
      for (const rid of q.rewardRecipes) expect(recipeById.has(rid), `${q.id} recipe ${rid}`).toBe(true);
      for (const aid of q.rewardManuals) expect(manualById.has(aid), `${q.id} manual ${aid}`).toBe(true);

      for (const st of q.stages) {
        if (st.requireLocation) {
          const dist = getContent("district", st.requireLocation.district);
          expect(dist, `${q.id} missing district ${st.requireLocation.district}`).toBeTruthy();
          expect(dist.rooms[st.requireLocation.inner], `${q.id} missing room ${st.requireLocation.inner}`).toBeTruthy();
        }
        if (st.requiresCook) {
          const dist = getContent("district", st.requiresCook.district);
          expect(dist, `${q.id} missing cook district ${st.requiresCook.district}`).toBeTruthy();
          expect(dist.rooms[st.requiresCook.inner], `${q.id} missing cook room ${st.requiresCook.inner}`).toBeTruthy();
        }
      }
    }
  });
});
