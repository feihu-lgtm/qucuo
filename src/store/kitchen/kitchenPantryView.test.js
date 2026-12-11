// 主厨门面与起灶外壳接入库房单测：空背包直调家园食材与炊具、先背包后库房新鲜度标注、左栏家什同步。
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { COOKWARE, makeDefaultCookware } from "../../domain/rules/economy/cooking.js";
import { saveChest } from "../../domain/rules/map/homestead.js";
import { cookDraftFromIntent, cookFirePlan, cookPanelModel, emptyCookDraft } from "./cookPanelView.js";
import { stoveShellView } from "./stoveShellView.js";

function makeMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    clear: () => { map.clear(); },
  };
}

const homeState = (inv = [], day = 2) => ({
  time: day * 24,
  inv,
  room: { name: "鱼定村" },
  innerRoomName: "灶房",
  varTree: {
    世界: {
      驻灶: {
        active: true,
        atStove: true,
        venueId: "kitchen_xibian",
        district: "鱼定村",
        innerRoom: "灶房",
      },
    },
  },
});

describe("cookPanelView / stoveShellView 库房联动", () => {
  const prevStorage = globalThis.localStorage;
  let storage;

  beforeEach(() => {
    storage = makeMemoryStorage();
    globalThis.localStorage = storage;
  });

  afterEach(() => {
    globalThis.localStorage = prevStorage;
  });

  it("在自家灶房空背包时展示库房食材与炊具，左栏家什同步且试裁不落盘", () => {
    const extraPot = COOKWARE.find((c) => !c.default);
    const chest = [
      { name: "牦牛腱子肉", category: "misc", quality: "白", tags: ["食材", "肉"] },
      { name: "贡措海盐", category: "misc", quality: "白", tags: ["调料"] },
      ...(extraPot ? [{ name: extraPot.name, category: "misc", quality: extraPot.quality || "白", tags: ["炊具"] }] : []),
    ];
    saveChest("溪边小屋", chest);
    const beforeRaw = storage.getItem("qucuo_chest_溪边小屋");

    const state = homeState([]);
    const model = cookPanelModel(state, emptyCookDraft());
    expect(model.pantryLabel).toBe("溪边小屋库房");
    const meat = model.materials.find((m) => m.name === "牦牛腱子肉");
    expect(meat).toMatchObject({ count: 1, invCount: 0, pantryCount: 1, left: 1 });
    if (extraPot) {
      expect(model.cookware.some((c) => c.id === extraPot.id)).toBe(true);
      expect(stoveShellView(state).cookware.some((c) => c.id === extraPot.id)).toBe(true);
    }

    const intentHit = cookDraftFromIntent(state, "炖一锅牦牛腱子肉");
    expect(intentHit?.draft.slots).toContain("牦牛腱子肉");

    const plan = cookFirePlan(state, { ...emptyCookDraft(), slots: ["牦牛腱子肉", null, null, null, null], techniqueId: "炖" });
    expect(plan.ok).toBe(true);
    expect(storage.getItem("qucuo_chest_溪边小屋")).toBe(beforeRaw);
  });

  it("背包与库房同名食材拆分展示囊/库数量，materialsLabel 按先背包后库房标新鲜度", () => {
    saveChest("溪边小屋", [
      { name: "鲜鱼", category: "misc", quality: "白", tags: ["食材", "鱼"], bornDay: 10, freshnessDays: 3 },
    ]);
    const inv = [
      { name: "鲜鱼", category: "misc", quality: "白", tags: ["食材", "鱼"], bornDay: 1, freshnessDays: 2 },
    ];
    const state = homeState(inv, 10);
    const model = cookPanelModel(state, emptyCookDraft());
    const fish = model.materials.find((m) => m.name === "鲜鱼");
    expect(fish).toMatchObject({ count: 2, invCount: 1, pantryCount: 1, left: 2 });

    const plan = cookFirePlan(state, { ...emptyCookDraft(), slots: ["鲜鱼", "鲜鱼", null, null, null], techniqueId: "炖" });
    expect(plan.ok).toBe(true);
    expect(plan.materialsLabel).toBe("鲜鱼（馊了）、鲜鱼");
  });
});
