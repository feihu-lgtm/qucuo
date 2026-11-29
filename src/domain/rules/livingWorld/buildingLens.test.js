// 建筑透镜（建筑接入活世界打样）：读局势与风声与在场人物、议价后实际倍率、标签与商铺改价。
import { describe, expect, it } from "vitest";
import { buildDefaultRegistry } from "../../data/livingWorld/index.js";
import { applyWorldPriceToShopItems, buildingLens, lensIsEmpty, worldPriceNotes } from "./buildingLens.js";

const registry = buildDefaultRegistry();
const state = (extra = {}) => ({
  time: 24 * 10 + 9,
  varTree: { 世界: { 据点局势: { 打箭炉: [{ id: "sit_herb_shortage", sinceDay: 9, expireDay: 12 }] } } },
  room: { name: "打箭炉", npcs: [{ name: "格桑", title: "马帮锅头", squadName: "康巴茶马帮" }, { name: "铁包金", beast: true }] },
  innerRoomName: null,
  ...extra,
});
const drugstore = { name: "番市藏药铺", type: "medicine", district: "打箭炉" };

describe("建筑透镜", () => {
  it("读出此地生效的局势卡、物价倍率与在场人物（不含兽类）", () => {
    const lens = buildingLens(state(), drugstore, { registry, stats: { 智谋: 5, 魅力: 5 } });
    expect(lens.situations.map((s) => s.label)).toContain("伤药紧俏");
    expect(lens.rawPriceMod).toEqual({ medicine: 1.3 });
    expect(lens.people.map((p) => p.name)).toEqual(["格桑"]);
    expect(lens.people[0].squadName).toBe("康巴茶马帮");
  });

  it("议价：智谋、魅力越高，实际倍率越接近 1，但只削溢价", () => {
    const low = buildingLens(state(), drugstore, { registry, stats: { 智谋: 5, 魅力: 5 } });
    const high = buildingLens(state(), drugstore, { registry, stats: { 智谋: 10, 魅力: 10 } });
    expect(low.effectivePriceMod.medicine).toBeLessThan(1.3);
    expect(high.effectivePriceMod.medicine).toBeLessThan(low.effectivePriceMod.medicine);
    expect(high.effectivePriceMod.medicine).toBeGreaterThan(1);
  });

  it("标签按实际成交倍率写、括注局势卡，议价生效时补一条说明", () => {
    const lens = buildingLens(state(), drugstore, { registry, stats: { 智谋: 10, 魅力: 10 } });
    const notes = worldPriceNotes(lens);
    const eff = Math.round((lens.effectivePriceMod.medicine - 1) * 100);
    expect(notes[0]).toBe(`伤药+${eff}%（伤药紧俏）`);
    expect(eff).toBeLessThan(30);
    expect(notes[1]).toContain("议价：局势加价少收 15%");
    expect(notes[1]).toContain("智谋 10");
  });

  it("商铺改价只动对应品类，记原价，不动卖价", () => {
    const items = [
      { name: "金疮药", category: "misc", buyPrice: 10, sellPrice: 5, consumable: { hpRestore: 0.2 } },
      { name: "雁翎刀", category: "weapon", buyPrice: 80, sellPrice: 40 },
    ];
    const [drug, blade] = applyWorldPriceToShopItems(items, { medicine: 1.3 });
    expect(drug).toMatchObject({ buyPrice: 13, basePrice: 10, sellPrice: 5, worldMod: 1.3 });
    expect(blade).toBe(items[1]);
    expect(applyWorldPriceToShopItems(items, null)).toBe(items);
  });

  it("没有局势、没有风声、没有人时透镜为空；缺注册表或据点时安全返回空透镜", () => {
    const quiet = buildingLens(state({ varTree: {}, room: { name: "打箭炉", npcs: [] } }), drugstore, { registry });
    expect(lensIsEmpty(quiet)).toBe(true);
    expect(worldPriceNotes(quiet)).toEqual([]);
    expect(lensIsEmpty(buildingLens(state(), drugstore, {}))).toBe(true);
  });
});
