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
  MASTER_CHEFS, ZHONGYUAN_MASTER_CHEFS, ZHONGYUAN_TRAINING_UNLOCKS,
  checkMasterTeachUnlocks, masterChefTeachRule, resolveMasterChef, unlockMasterTeachRecipe,
} from "../domain/rules/kitchen/masterChefs.js";
import { resolveStageRewards, stageRewardPatches } from "../domain/rules/quests/questRewards.js";
import { applyPatches } from "../domain/rules/state/applyPatches.js";
import { QUCUO_QUESTS } from "../domain/data/quests/qucuoQuests.js";
import { isQuestGateOpen } from "../domain/rules/quests/questEngine.js";
import { dishesMeetCookReq, hitDishForCookReq } from "../domain/rules/quests/questCookGate.js";
import { CELLAR_RECIPES, probeCellarDown, settleCellarDown } from "../domain/rules/kitchen/cellarBrewing.js";
import { readRenownLedger } from "../domain/rules/life/renown.js";
import { factionRepOf } from "../domain/rules/economy/factionRep.js";
import { readManuals } from "../domain/rules/kitchen/culinaryManuals.js";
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
    for (const name of ["孔令仪", "周清漪", "赵明凰", "秦红勺", "梁玉盏", "雷湘君", "林海棠"]) {
      expect(resolveMasterChef(name), name).toBeTruthy();
    }
    for (const r of ZY_RECIPES.filter((x) => x.unlockType === "master_teach")) {
      expect(resolveMasterChef(r.masterId), `${r.id} masterId`).toBeTruthy();
      if (r.coMasterId) expect(resolveMasterChef(r.coMasterId), `${r.id} coMasterId`).toBeTruthy();
      for (const cm of r.coMasterIds || []) expect(resolveMasterChef(cm), `${r.id} coMasterIds`).toBeTruthy();
    }
    // 验多师合授（RCP-280 岭南山海百鲜聚宝盆：梁玉盏 / 林海棠 / 雷湘君）
    const baseState = { varTree: { 世界: { 灶艺: {} } } };
    expect(unlockMasterTeachRecipe(baseState, "RCP-280", "梁玉盏").ok).toBe(true);
    expect(unlockMasterTeachRecipe(baseState, "RCP-280", "林海棠").ok).toBe(true);
    expect(unlockMasterTeachRecipe(baseState, "RCP-280", "雷湘君").ok).toBe(true);
    expect(unlockMasterTeachRecipe(baseState, "RCP-280", "孔令仪").ok).toBe(false);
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
      for (const reqId of [].concat(q.requiresQuestCompleted || [])) expect(questById.has(reqId), `${q.id} req ${reqId}`).toBe(true);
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

describe("COOK-14 PR #955 Devin Review 追修回归（6 项闭环）", () => {
  const applyVarTreePatches = (patches, initTree = { 世界: { 威望: 0, 灶艺: {} } }) => {
    const res = applyPatches({ char: { money: 0 }, inv: [], flags: [], exp: 0, pot: 0, varTree: initTree }, patches);
    return res.state.varTree;
  };

  it("追修 #1 & #5：12 个中原任务末段 onReach 真实解锁菜谱与功法，且厨名/商名/侠名/丐帮声誉落进各自真实账本", () => {
    for (const q of ZHONGYUAN_CULINARY_QUESTS) {
      const lastStage = q.stages[q.stages.length - 1];
      const rewards = resolveStageRewards(lastStage, [lastStage.completionFlag]);
      expect(rewards, q.id).toBeTruthy();
      expect(rewards.recipes, `${q.id} onReach.recipes`).toEqual(q.rewardRecipes);
      expect(rewards.manuals, `${q.id} onReach.manuals`).toEqual(q.rewardManuals);
      expect(rewards.reputation || 0, `${q.id} 不混进世界威望`).toBe(0);

      const vt = applyVarTreePatches(stageRewardPatches(rewards));
      for (const rid of q.rewardRecipes) {
        const rec = RECIPES.find((r) => r.id === rid);
        expect(vt.世界.灶艺.unlockedRecipes || [], `${q.id} 应解锁 ${rid}`).toContain(rec.name);
      }
      for (const aid of q.rewardManuals) {
        expect(readManuals(vt), `${q.id} 应学会 ${aid}`).toContain(aid);
      }
      expect(vt.世界.威望).toBe(0);
    }

    // 专项抽检：QST-037 厨名+30、QST-040 商名+30、QST-043 侠名+25、QST-041 丐帮声誉+20
    const q37 = ZHONGYUAN_CULINARY_QUESTS.find((q) => q.questCode === "QST-037");
    const vt37 = applyVarTreePatches(stageRewardPatches(resolveStageRewards(q37.stages.at(-1))));
    expect(readRenownLedger(vt37).厨名).toBe(30);

    const q40 = ZHONGYUAN_CULINARY_QUESTS.find((q) => q.questCode === "QST-040");
    const vt40 = applyVarTreePatches(stageRewardPatches(resolveStageRewards(q40.stages.at(-1))));
    expect(readRenownLedger(vt40).商名).toBe(30);

    const q43 = ZHONGYUAN_CULINARY_QUESTS.find((q) => q.questCode === "QST-043");
    const vt43 = applyVarTreePatches(stageRewardPatches(resolveStageRewards(q43.stages.at(-1))));
    expect(readRenownLedger(vt43).侠名).toBe(25);

    const q41 = ZHONGYUAN_CULINARY_QUESTS.find((q) => q.questCode === "QST-041");
    const vt41 = applyVarTreePatches(stageRewardPatches(resolveStageRewards(q41.stages.at(-1))));
    expect(factionRepOf(vt41, "丐帮")).toBe(20);
  });

  it("追修 #2：其余 18 道非任务中原大厨亲授菜谱可经斗厨胜出/好感/阶位自动触发 unlockMasterTeachRecipe 学会", () => {
    const questRecipeIds = new Set(ZHONGYUAN_CULINARY_QUESTS.flatMap((q) => q.rewardRecipes));
    const nonQuestMasters = ZY_RECIPES
      .filter((r) => r.unlockType === "master_teach" && !questRecipeIds.has(r.id))
      .map((r) => r.id)
      .sort();
    expect(nonQuestMasters).toHaveLength(18);
    expect(ZHONGYUAN_TRAINING_UNLOCKS.map((u) => u.recipeId).sort()).toEqual(nonQuestMasters);

    // 零进度状态不解锁任何亲授
    expect(checkMasterTeachUnlocks({ varTree: { 世界: { 灶艺: {} } } })).toBeNull();

    // 达标状态（好感 85 + 四阶主厨 + 孟三娘踢馆胜出）应一次性解锁全部 18 道且幂等
    const roles = Object.fromEntries(MASTER_CHEFS.map((c) => [c.name, { 好感度: 85 }]));
    const fullState = {
      varTree: {
        角色: roles,
        世界: {
          人生: { 营生: { stage: "主厨" } },
          灶艺: { 踢馆: { meng_sanniang: { won: true, score: 88, day: 10 } } },
        },
      },
    };
    const out = checkMasterTeachUnlocks(fullState);
    expect(out).toBeTruthy();
    expect(out.unlockedIds.sort()).toEqual(nonQuestMasters);
    const nextVt = out.changes.varTree(fullState.varTree);
    expect(nextVt.世界.灶艺.unlockedRecipes).toHaveLength(18);
    // 幂等：再跑 masterChefTeachRule 返回 null
    expect(masterChefTeachRule.run({ varTree: nextVt })).toBeNull();
  });

  it("追修 #3：isQuestGateOpen 严格校验多前置任务与阶位/属性/酒窖门槛（缺一不开，全齐才开）", () => {
    const q37 = ZHONGYUAN_CULINARY_QUESTS.find((q) => q.questCode === "QST-037");
    expect(isQuestGateOpen(q37, {}, [], { 世界: { 人生: { 营生: { stage: "帮厨" }, 名号: { 厨名: 250 } } } })).toBe(false);
    expect(isQuestGateOpen(q37, {}, [], { 世界: { 人生: { 营生: { stage: "掌勺" }, 名号: { 厨名: 199 } } } })).toBe(false);
    expect(isQuestGateOpen(q37, {}, [], { 世界: { 人生: { 营生: { stage: "掌勺" }, 名号: { 厨名: 200 } } } })).toBe(true);

    const q48 = ZHONGYUAN_CULINARY_QUESTS.find((q) => q.questCode === "QST-048");
    const gmVt = { 世界: { 人生: { 营生: { stage: "宗师" } } } };
    // 只完成 QST-039 不能开 QST-048
    expect(isQuestGateOpen(q48, { cook_zy_qst039: { status: "completed" } }, [], gmVt)).toBe(false);
    // 四前置全齐但阶位不够四阶也不开
    const all4 = {
      cook_zy_qst039: { status: "completed" },
      cook_zy_qst044: { status: "completed" },
      cook_zy_qst045: { status: "completed" },
      cook_zy_qst046: { status: "completed" },
    };
    expect(isQuestGateOpen(q48, all4, [], { 世界: { 人生: { 营生: { stage: "主厨" } } } })).toBe(false);
    // 四前置 + 五阶宗师才开
    expect(isQuestGateOpen(q48, all4, [], gmVt)).toBe(true);

    // 溪边小屋灶房自带酒窖：空酒窖（尚未开酿）也满足 QST-046，不卡死 QST-048；显式禁用/未建时才拦下
    const q46 = ZHONGYUAN_CULINARY_QUESTS.find((q) => q.questCode === "QST-046");
    expect(isQuestGateOpen(q46, {}, [], { 世界: {} })).toBe(true);
    expect(isQuestGateOpen(q46, {}, [], { 世界: { 酒窖: { tanks: [] } } })).toBe(true);
    expect(isQuestGateOpen(q46, {}, [], { 世界: { 酒窖: { built: false } } })).toBe(false);
    expect(isQuestGateOpen(q46, {}, ["cellar_locked"], { 世界: {} })).toBe(false);

    // 武学门控（QST-039 剑法/刀法 ≥ 50、QST-043 硬功 ≥ 35）：兼容 martialDims.js 真实 dims/arts 字段及 varTree 兜底
    const q39 = ZHONGYUAN_CULINARY_QUESTS.find((q) => q.questCode === "QST-039");
    expect(isQuestGateOpen(q39, {}, [], { 世界: {} }, 0, { martialDims: { dims: {}, arts: { 剑法: 49, 刀法: 40 } } })).toBe(false);
    expect(isQuestGateOpen(q39, {}, [], { 世界: {} }, 0, { martialDims: { dims: {}, arts: { 剑法: 50 } } })).toBe(true);
    expect(isQuestGateOpen(q39, {}, [], { 世界: {} }, 0, { martialDims: { dims: {}, arts: { 刀法: 55 } } })).toBe(true);
    expect(isQuestGateOpen(q39, {}, [], { 角色: { 玩家: { martialDims: { arts: { 剑法: 52 } } } } })).toBe(true);

    const q43 = ZHONGYUAN_CULINARY_QUESTS.find((q) => q.questCode === "QST-043");
    expect(isQuestGateOpen(q43, {}, [], { 世界: {} }, 0, { martialDims: { dims: { 硬功: 34 }, arts: {} } })).toBe(false);
    expect(isQuestGateOpen(q43, {}, [], { 世界: {} }, 0, { martialDims: { dims: { 硬功: 35 }, arts: {} } })).toBe(true);
    expect(isQuestGateOpen(q43, {}, [], { 角色: { 玩家: { martialDims: { dims: { 硬功: 40 } } } } })).toBe(true);

    // COOK-13 (36) + COOK-14 (12) 共 48 个厨艺任务全部并存
    const culinaryIds = QUCUO_QUESTS.filter((q) => /^QST-\d{3}$/.test(q.id) || /^QST-\d{3}$/.test(q.questCode || ""));
    expect(culinaryIds).toHaveLength(48);
  });

  it("追修 #4：dishesMeetCookReq 校验核心食材约束，无关高分菜不通过、对口菜品高分通过", () => {
    const q37 = ZHONGYUAN_CULINARY_QUESTS.find((q) => q.questCode === "QST-037");
    const cookReq = q37.stages.find((st) => st.requiresCook).requiresCook;
    const unrelatedFish = [{
      seq: 5, district: "锦官城", inner: "醉仙楼·后厨", score: 96,
      name: "冷锅鱼", materials: ["青衣江团鱼", "熊山花椒"],
    }];
    expect(dishesMeetCookReq(unrelatedFish, cookReq, 0)).toBe(false);
    expect(hitDishForCookReq(unrelatedFish, cookReq, 0)).toBeNull();

    const matchingSeaCucumber = [{
      seq: 6, district: "锦官城", inner: "醉仙楼·后厨", score: 86,
      name: "鲁味葱烧辽海参", materials: ["胶东干海参", "章丘甜杆大葱", "烟台干贝瑶柱"],
    }];
    expect(dishesMeetCookReq(matchingSeaCucumber, cookReq, 0)).toBe(true);
    expect(hitDishForCookReq(matchingSeaCucumber, cookReq, 0)?.seq).toBe(6);
  });

  it("追修 #6：即墨老黄酒曲与绍兴花雕陈曲接入溪边酒窖 CELLAR_RECIPES 可真实开酿", () => {
    const jimo = CELLAR_RECIPES.find((r) => r.qu === "即墨老黄酒曲");
    const huadiao = CELLAR_RECIPES.find((r) => r.qu === "绍兴花雕陈曲");
    expect(jimo?.result).toBe("即墨老黄酒");
    expect(huadiao?.result).toBe("绍兴花雕女儿红");

    const baseState = {
      time: 240,
      room: { name: "鱼定村" },
      innerRoomName: "灶房",
      inv: [{ name: "麦芽" }, { name: "即墨老黄酒曲" }, { name: "蜀南大米" }, { name: "绍兴花雕陈曲" }],
      char: { special: { 根骨: 5, 悟性: 5, 体魄: 5, 身法: 5 } },
      varTree: { 世界: {} },
    };
    expect(probeCellarDown(baseState, { recipeId: jimo.id }).pass).toBe(true);
    const down1 = settleCellarDown(baseState, { recipeId: jimo.id });
    expect(down1?.changes?.varTree).toBeTypeOf("function");
    const vt1 = down1.changes.varTree(baseState.varTree);
    expect(vt1.世界.酒窖.tanks[0].recipeId).toBe(jimo.id);
    expect(probeCellarDown(baseState, { recipeId: huadiao.id }).pass).toBe(true);
    const down2 = settleCellarDown(baseState, { recipeId: huadiao.id });
    expect(down2?.changes?.varTree).toBeTypeOf("function");
    const vt2 = down2.changes.varTree(baseState.varTree);
    expect(vt2.世界.酒窖.tanks[0].recipeId).toBe(huadiao.id);
  });
});
