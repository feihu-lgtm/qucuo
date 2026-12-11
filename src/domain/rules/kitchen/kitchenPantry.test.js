// 灶房库房单测：4 处自有家园箱直连与保鲜折算、18 处店灶/门派灶/公共灶按菜谱备料与跨日补货、先背包后库房扣料。
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CATALOG_INDEX, makeNamedItem } from "../../data/items/catalog.js";
import { RECIPES } from "../economy/cooking.js";
import { shelveItem } from "../economy/cookArt.js";
import { freshnessOf } from "../economy/pouch.js";
import { loadChest, saveChest } from "../map/homestead.js";
import { BORROW_RULES } from "./kitchenBorrow.js";
import { cookDish } from "./cookDish.js";
import { consumeBackpackThenPantry, pantryForState, pantryPreviewItems, saveKitchenPantry } from "./kitchenPantry.js";

function makeMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    clear: () => { map.clear(); },
  };
}

const stoveState = (venueId, extra = {}) => ({
  time: (extra.day ?? 1) * 24,
  inv: extra.inv ?? [],
  room: { name: extra.district ?? "鱼定村" },
  innerRoomName: extra.innerRoom ?? "灶房",
  varTree: {
    世界: {
      驻灶: {
        active: extra.atStove ?? true,
        atStove: extra.atStove ?? true,
        venueId,
        district: extra.district ?? "鱼定村",
        innerRoom: extra.innerRoom ?? "灶房",
        ...(extra.scene ? { scene: extra.scene } : {}),
      },
    },
  },
});

describe("kitchenPantry 自有家园与店铺库房", () => {
  const prevStorage = globalThis.localStorage;
  let storage;

  beforeEach(() => {
    storage = makeMemoryStorage();
    globalThis.localStorage = storage;
  });

  afterEach(() => {
    globalThis.localStorage = prevStorage;
  });

  it("4 处自有家园灶房直连对应 qucuo_chest_<house>，空箱不自动补货", () => {
    const homes = [
      ["kitchen_xibian", "溪边小屋", "鱼定村"],
      ["kitchen_shanbie", "山间别墅", "天都镇"],
      ["kitchen_bieyuan", "弟子别院", "雪山派"],
      ["kitchen_shuwang", "蜀王庄", "锦官城"],
    ];
    for (const [id, house, district] of homes) {
      saveChest(house, [makeNamedItem("牦牛骨") || { name: "牦牛骨", tags: ["食材"] }]);
      const p = pantryForState(stoveState(id, { district, day: 2 }));
      expect(p?.kind).toBe("home");
      expect(p?.key).toBe(house);
      expect(p?.label).toBe(`${house}库房`);
      expect(p?.items).toHaveLength(1);

      saveChest(house, []);
      const empty = pantryForState(stoveState(id, { district, day: 2 }));
      expect(empty?.items).toEqual([]);
    }
  });

  it("缺少 venueId 的旧家园驻灶存档按屋名与据点兜底，未知占位 id 与野炊返回 null", () => {
    saveChest("溪边小屋", [{ name: "牦牛骨", tags: ["食材"] }]);
    expect(pantryForState(stoveState("", { district: "鱼定村", innerRoom: "灶房" }))?.key).toBe("溪边小屋");
    expect(pantryForState(stoveState("", { district: "锦官城", innerRoom: "灶房" }))).toBeNull();
    expect(pantryForState(stoveState("laosun", { district: "鱼定村", innerRoom: "老孙饭馆" }))).toBeNull();
    expect(pantryForState(stoveState("laosun_kitchen", { district: "鱼定村", innerRoom: "老孙饭馆" }))).toBeNull();
    expect(pantryForState(stoveState("kitchen_xibian", { atStove: false }))).toBeNull();
    expect(pantryForState(stoveState("kitchen_xibian", { scene: { kind: "camp", cookwareId: "iron_pot" } }))).toBeNull();
  });

  it("自家库房预览与 cookDish 扣用均按 unshelveItem 折算架存 3 倍保鲜且不改原件", () => {
    const freshTemplate = Object.values(CATALOG_INDEX).find((it) => Number.isFinite(it?.freshnessDays) && it.freshnessDays >= 2 && it.freshnessDays <= 4)
      || { name: "鲜鱼", category: "misc", quality: "白", tags: ["食材", "鲜鱼"], freshnessDays: 3 };
    const shelved = shelveItem({ ...freshTemplate, bornDay: 1 }, 1);
    const keep = shelveItem({ ...freshTemplate, bornDay: 1 }, 1);
    saveChest("溪边小屋", [shelved, keep]);

    const pantry = pantryForState(stoveState("kitchen_xibian", { day: 4 }));
    const preview = pantryPreviewItems(pantry, 4);
    expect(preview[0].shelvedDay).toBeUndefined();
    expect(preview[0].bornDay).toBeGreaterThan(1);
    expect(pantry.items[0].shelvedDay).toBe(1);
    expect(freshnessOf(preview[0], 4).state).toBe("新鲜");

    const res = cookDish(stoveState("kitchen_xibian", { day: 4 }), { materials: [freshTemplate.name], techniqueId: "炖", pantry });
    expect(res.refuse).toBeUndefined();
    expect(res.fromPantry).toHaveLength(1);
    expect(res.fromPantry[0].shelvedDay).toBeUndefined();
    expect(res.nextPantry).toHaveLength(1);
    expect(res.nextPantry[0].shelvedDay).toBe(1);

    // cookDish 为纯函数，未调用 saveKitchenPantry 前库房不变
    expect(loadChest("溪边小屋")).toHaveLength(2);
    saveKitchenPantry(res.pantry, res.nextPantry, res.day);
    expect(loadChest("溪边小屋")).toHaveLength(1);
  });

  it("全部 18 处非自有灶房均可确定性按常规菜谱生成库房，且同日扣减、跨日补齐", () => {
    const venues = Object.values(BORROW_RULES).filter((r) => r.kind !== "own");
    expect(venues).toHaveLength(18);
    const nonMasterRecipes = RECIPES.filter((r) => r.unlockType !== "master_teach" && !r.noShopRandom && Array.isArray(r.materials) && r.materials.length > 0);

    for (const rule of venues) {
      const stateDay1 = stoveState(rule.id, { district: rule.district, day: 1 });
      const first = pantryForState(stateDay1);
      const second = pantryForState(stateDay1);
      expect(first?.kind, rule.id).toBe("venue");
      expect(first?.items.length, rule.id).toBeGreaterThan(0);
      expect(first.items.map((i) => i.name)).toEqual(second.items.map((i) => i.name));
      // 读操作不落盘
      expect(storage.getItem(`qucuo_pantry_${rule.id}`)).toBeNull();

      const counts = new Map();
      for (const it of first.items) {
        expect(CATALOG_INDEX[it.name], `${rule.id} 未知物品 ${it.name}`).toBeTruthy();
        expect(it.bornDay, `${rule.id} ${it.name} 不应带 bornDay`).toBeUndefined();
        expect(it.shelvedDay, `${rule.id} ${it.name} 不应带 shelvedDay`).toBeUndefined();
        counts.set(it.name, (counts.get(it.name) || 0) + 1);
      }

      const hasFullRecipe = nonMasterRecipes.some((r) => {
        const need = new Map();
        for (const m of r.materials) need.set(m, (need.get(m) || 0) + 1);
        return [...need.entries()].every(([m, n]) => (counts.get(m) || 0) >= n);
      });
      expect(hasFullRecipe, `${rule.id} 应至少备齐一道完整常规菜谱`).toBe(true);
    }

    // 同日扣减持久化、跨日自动补齐
    const laosun = pantryForState(stoveState("kitchen_laosun", { day: 3 }));
    const originalLen = laosun.items.length;
    saveKitchenPantry(laosun, laosun.items.slice(1), 3);
    expect(pantryForState(stoveState("kitchen_laosun", { day: 3 })).items).toHaveLength(originalLen - 1);
    expect(pantryForState(stoveState("kitchen_laosun", { day: 4 })).items).toHaveLength(originalLen);
  });

  it("consumeBackpackThenPantry 与 cookDish 严格按「先背包后库房」扣料且缺料零修改", () => {
    const inv = [{ name: "青稞面", tag: "inv1" }];
    const pantryItems = [{ name: "青稞面", tag: "p1" }, { name: "青稞面", tag: "p2" }, { name: "酥油", tag: "p3" }];

    // 背包够用时不碰库房
    const invOnly = consumeBackpackThenPantry(inv, pantryItems, ["青稞面"]);
    expect(invOnly.ok).toBe(true);
    expect(invOnly.nextInventory).toHaveLength(0);
    expect(invOnly.nextPantry).toHaveLength(3);
    expect(invOnly.fromPantry).toHaveLength(0);

    // 背包不足时先扣完背包，再从库房补齐
    const split = consumeBackpackThenPantry(inv, pantryItems, ["青稞面", "青稞面", "酥油"]);
    expect(split.ok).toBe(true);
    expect(split.nextInventory).toHaveLength(0);
    expect(split.nextPantry.map((x) => x.tag)).toEqual(["p2"]);
    expect(split.fromInv.map((x) => x.tag)).toEqual(["inv1"]);
    expect(split.fromPantry.map((x) => x.tag)).toEqual(["p1", "p3"]);

    // 原数组不被修改
    expect(inv).toHaveLength(1);
    expect(pantryItems).toHaveLength(3);

    // 背包与库房合计不足时拒绝并返回库房名
    const pantry = { kind: "home", key: "溪边小屋", label: "溪边小屋库房", items: pantryItems };
    const refused = cookDish(stoveState("kitchen_xibian", { inv }), { materials: ["不存在的珍稀料"], techniqueId: "炖", pantry });
    expect(refused.refuse).toContain("溪边小屋库房");
    expect(inv).toHaveLength(1);
    expect(pantryItems).toHaveLength(3);
  });
});
