import { describe, expect, it } from "vitest";
import { consumeItem, pickGroundItem } from "./logic.js";

const state = (overrides = {}) => ({
  char: { hp: [40, 100], special: { 体魄: 5 } },
  skills: [],
  inv: ["小还丹"],
  flags: [],
  room: { items: ["石子"] },
  time: 6,
  varTree: {},
  ...overrides,
});

describe("item logic", () => {
  it("uses a consumable, removes it, logs the result, and advances time", () => {
    const current = state();
    const result = consumeItem(current, { name: "测试丹", consumable: { hpRestore: 0.5 } });

    expect(result.logs[0].t).toBe("item");
    expect(result.changes.char(current.char).hp[0]).toBe(90);
    expect(result.changes.inv([current.inv[0], { name: "测试丹" }])).toEqual([current.inv[0]]);
    expect(result.changes.time(6)).toBe(7);
  });

  it.each([
    [state(), "石子", "并非可服用之物"],
    [state(), { name: "战斗药", consumable: { energyRestore: 10 } }, "切磋"],
  ])("refuses unsupported consumable %s", (current, item, expectedText) => {
    expect(consumeItem(current, item).logs[0].text).toContain(expectedText);
  });

  it("noCatalog 盾：撞图鉴药名的拾取物不吃图鉴药效", () => {
    // 玫瑰花酿是图鉴具名药（consumable 回血）；条件券新铸的同名拾取物不得服用
    const current = state();
    const result = consumeItem(current, { name: "玫瑰花酿", noCatalog: true, quality: "蓝", category: "misc" });
    expect(result.logs[0].text).toContain("并非可服用之物");
    expect(result.changes?.char).toBeUndefined();
    // 对照：无盾的同名对象仍按图鉴药效服用（原行为不变）
    const plain = consumeItem(current, { name: "玫瑰花酿" });
    expect(plain.logs[0].text).not.toContain("并非可服用之物");
  });

  it("picks up a ground item and records the tally before advancing time", () => {
    const current = state();
    const result = pickGroundItem(current, "石子");
    expect(result.changes.inv(current.inv)).toEqual(["小还丹", "石子"]);
    expect(result.changes.room(current.room).items).toEqual([]);
    expect(result.changes.time(current.time)).toBe(7);
    expect(result.changes.varTree(current.varTree).世界.起居注.today.pickGround).toBe(1);
    expect(result.logs).toEqual([{ t: "item", text: "  ✓ 你拾起「石子」，收入囊中。" }]);
  });

  it.each(["石子", { id: "stone", name: "石子" }])("ignores a queued duplicate pickup of %s", (item) => {
    const current = state({ room: { items: [item] } });
    const first = pickGroundItem(current, item);
    const afterPickup = { ...current };
    for (const [key, update] of Object.entries(first.changes)) {
      afterPickup[key] = update(current[key]);
    }

    expect(afterPickup.inv).toEqual(["小还丹", item]);
    expect(afterPickup.time).toBe(7);
    expect(afterPickup.room.items).toEqual([]);
    expect(pickGroundItem(afterPickup, item)).toEqual({});
  });

  it("does not pick up a different item with the same name as a stale identified item", () => {
    const current = state({ room: { items: [{ id: "other", name: "石子" }] } });
    expect(pickGroundItem(current, { id: "gone", name: "石子" })).toEqual({});
  });

  it("does nothing when ground items are missing", () => {
    expect(pickGroundItem(state({ room: {} }), "石子")).toEqual({});
  });
});

describe("PR-4A 菜谱配方研读解锁与烹饪栏闭环", () => {
  it("背包研读「狗不理包子配方」：消耗 1 份配方、写入 unlockedRecipes、重复研读防重不扣物", () => {
    const scroll1 = { id: "rec_1", name: "狗不理包子配方", category: "misc", quality: "绿", tags: ["食谱"] };
    const scroll2 = { id: "rec_2", name: "狗不理包子配方", category: "misc", quality: "绿", tags: ["食谱"] };
    const st = state({ inv: [scroll1, scroll2], varTree: { 世界: { 威望: 5 } } });

    const first = consumeItem(st, scroll1);
    expect(first.changes).toBeTruthy();
    expect(first.logs[0].text).toContain("学会了名菜「狗不理包子」");

    const nextInv = first.changes.inv(st.inv);
    const nextVarTree = first.changes.varTree(st.varTree);
    expect(nextInv.map((x) => x.id)).toEqual(["rec_2"]);
    expect(nextVarTree.世界.灶艺.unlockedRecipes).toEqual(["狗不理包子"]);
    expect(nextVarTree.世界.威望).toBe(5);

    // 重复研读第二份同名配方：提示已掌握，不消耗背包物品
    const stAfter = { ...st, inv: nextInv, varTree: nextVarTree, time: first.changes.time(st.time) };
    const second = consumeItem(stAfter, scroll2);
    expect(second.changes).toBeUndefined();
    expect(second.logs[0].text).toContain("烂熟于心");
  });

  it("未学会「狗不理包子」时无法在灶台命中成谱；研读学会后烹饪栏与 cookMeal 均可按真实食材下锅制作", async () => {
    const { cookMeal } = await import("../buildings/venue.js");
    const { matchRecipe } = await import("../../domain/rules/economy/cooking.js");
    const { gameStore } = await import("../../store/gameStore.js");
    const { cookPanelView } = await import("../../store/cookView.js");
    const { itemArtUrl } = await import("../../ui/art/art.js");

    const mats = ["藏香猪五花", "鱼定村野葱油", "鱼定村青稞", "天都镇酱油"];
    const baseSt = state({
      char: { hp: [50, 100], special: { 体魄: 5, 身法: 5, 根骨: 5, 悟性: 5 } },
      inv: [
        { id: "rec_gbl", name: "狗不理包子配方", category: "misc", quality: "绿", tags: ["食谱"] },
        { id: "pot_1", name: "竹编蒸笼（三层）", category: "misc", quality: "绿" },
        ...mats.map((name, i) => ({ id: `m_${i}`, name, category: "misc" })),
      ],
      room: { name: "鱼定村" },
      innerRoomName: "灶房",
    });

    // 1. 未学会前：matchRecipe 返回 null，烹饪栏不展示未学专属菜谱，cookMeal 不会出「狗不理包子」
    expect(matchRecipe(mats, "蒸", [])).toBeNull();
    const prevStore = gameStore.getState();
    gameStore.setState({ ...prevStore, ...baseSt });
    const viewBefore = cookPanelView({ materials: mats, techniqueId: "蒸" });
    expect(viewBefore.learnedExclusiveRecipes.map((r) => r.name)).not.toContain("狗不理包子");

    const cookedBefore = cookMeal(baseSt, {
      materials: mats,
      techniqueId: "蒸",
      cookwareId: "zhenglong",
      freestyle: true,
      dish: { name: null, hpDelta: 10, buffs: [] },
    });
    const vtBefore = cookedBefore.changes.varTree(baseSt.varTree);
    expect(vtBefore.世界.灶艺.dishes.at(-1)?.name).not.toBe("狗不理包子");

    // 2. 研读配方学会
    const learn = consumeItem(baseSt, baseSt.inv[0]);
    const learnedSt = {
      ...baseSt,
      inv: learn.changes.inv(baseSt.inv),
      varTree: learn.changes.varTree(baseSt.varTree),
      time: learn.changes.time(baseSt.time),
    };

    // 3. 学会后：烹饪栏列出「狗不理包子」，matchRecipe 命中，cookMeal 真实做成「狗不理包子」并回血
    gameStore.setState({ ...prevStore, ...learnedSt });
    const viewAfter = cookPanelView({ materials: mats, techniqueId: "蒸" });
    expect(viewAfter.learnedExclusiveRecipes.map((r) => r.name)).toContain("狗不理包子");
    expect(matchRecipe(mats, "蒸", viewAfter.unlockedRecipes)?.name).toBe("狗不理包子");

    const cookedAfter = cookMeal(learnedSt, {
      materials: mats,
      techniqueId: "蒸",
      cookwareId: "zhenglong",
      freestyle: false,
      dish: { name: "狗不理包子", hpDelta: 24, buffs: [] },
    });
    const vtAfter = cookedAfter.changes.varTree(learnedSt.varTree);
    expect(vtAfter.世界.灶艺.dishes.at(-1)?.name).toBe("狗不理包子");
    expect(cookedAfter.changes.char.hp[0]).toBeGreaterThan(50);

    // 4. 新菜与配方无断图（兜底图均存在）
    expect(itemArtUrl({ name: "狗不理包子", category: "food" })).toMatch(/\.webp$/);
    expect(itemArtUrl({ name: "狗不理包子配方", category: "misc" })).toMatch(/\.webp$/);

    gameStore.setState(prevStore);
  });
});

describe("PR #941 Devin Review 追修回归", () => {
  it("除狗不理包子配方外，其余 18 份新配方卷轴均已登记至 ITEM_DISTRIBUTION 商铺来源", async () => {
    const { RECIPES } = await import("../../domain/rules/economy/cooking.js");
    const { ITEM_DISTRIBUTION } = await import("../../domain/data/items/distribution.js");
    const purchasable = RECIPES.filter((r) => r.requiresUnlock && !r.noShopRandom && r.scrollName !== "狗不理包子配方");
    expect(purchasable).toHaveLength(186);
    for (const r of purchasable) {
      const entry = ITEM_DISTRIBUTION[r.scrollName];
      expect(entry, r.scrollName).toBeTruthy();
      expect(entry.regions.length, r.scrollName).toBeGreaterThan(0);
      expect(entry.shopTypes.length, r.scrollName).toBeGreaterThan(0);
    }
  });

  it("口头点菜（如买麻婆豆腐/买包子）不会子串误匹配到配方卷轴；指名买配方则正常成交", async () => {
    const { planVerbalPurchase } = await import("../../domain/rules/npc/npcShop.js");
    const shelf = [
      { name: "麻婆豆腐配方", category: "misc", tags: ["食谱"], recipeName: "麻婆豆腐", buyPrice: 30, qty: 2 },
      { name: "狗不理包子配方", category: "misc", tags: ["食谱"], recipeName: "狗不理包子", buyPrice: 30, qty: 1 },
    ];
    expect(planVerbalPurchase(shelf, "买一份麻婆豆腐", 100).status).toBe("notFound");
    expect(planVerbalPurchase(shelf, "买两个包子", 100).status).toBe("notFound");
    const exactBuy = planVerbalPurchase(shelf, "买一份麻婆豆腐配方", 100);
    expect(exactBuy.status).toBe("deal");
    expect(exactBuy.item.name).toBe("麻婆豆腐配方");
  });

  it("变质/黑暗料理成菜（darkDish/spoiled）绝不沿用图鉴新鲜成菜的回血与增益", async () => {
    const { consumableOfItem } = await import("../../domain/data/items/catalogOps.js");
    const darkGbl = { id: "d1", name: "狗不理包子", category: "food", quality: "白", darkDish: true, tags: ["食品", "菜肴"] };
    const spoiledMapo = { id: "d2", name: "麻婆豆腐", category: "food", quality: "白", spoiled: true };
    expect(consumableOfItem(darkGbl)).toBeNull();
    expect(consumableOfItem(spoiledMapo)).toBeNull();
    const res = consumeItem(state({ inv: [darkGbl] }), darkGbl);
    expect(res.changes).toBeUndefined();
    expect(res.logs[0].text).toContain("并非可服用之物");
  });

  it("未研读学会的新菜谱不会提前进入分号菜单或苏唐外烩，学会后正常可用", async () => {
    const { openShopOptions } = await import("../../store/foodNetworkView.js");
    const { menuDishOf } = await import("../../domain/rules/kitchen/foodNetwork.js");
    const { suTangProxyMenu } = await import("../../domain/rules/kitchen/chefErrand.js");
    const { RECIPES } = await import("../../domain/rules/economy/cooking.js");

    const baseSt = state({ room: { name: "锦官城" }, innerRoomName: "醉仙楼", varTree: { 世界: {} } });
    expect(openShopOptions(baseSt).dishes).not.toContain("麻婆豆腐");
    expect(menuDishOf("麻婆豆腐", [], [])).toBeNull();

    const learnedSt = state({
      room: { name: "锦官城" },
      innerRoomName: "醉仙楼",
      varTree: { 世界: { 灶艺: { unlockedRecipes: ["麻婆豆腐"] } } },
    });
    expect(openShopOptions(learnedSt).dishes).toContain("麻婆豆腐");
    expect(menuDishOf("麻婆豆腐", [], ["麻婆豆腐"])?.name).toBe("麻婆豆腐");

    // 苏唐外烩：仅提供 3 道未学专属菜谱的食材时，未学返回 null，学会后返回 3 道
    const threeNew = RECIPES.filter((r) => r.requiresUnlock).slice(0, 3);
    const mats = threeNew.flatMap((r) => r.materials).map((name) => ({ name }));
    expect(suTangProxyMenu(mats, { strict: false }, [])).toBeNull();
    const proxyUnlocked = suTangProxyMenu(mats, { strict: false }, threeNew.map((r) => r.name));
    expect(proxyUnlocked).toHaveLength(3);
  });
});
