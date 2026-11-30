import { describe, expect, it } from "vitest";
import { cachedArrivalRoadChance } from "./encounter.js";
import { encounterChance } from "../../domain/rules/map/encounter.js";
import { ROAD_EVENT_SHARE } from "../../domain/rules/livingWorld/roadEvents.js";

describe("回访据点的路遇概率", () => {
  it("格子预埋了过路人：照原口径按 ROAD_EVENT_SHARE 换路遇", () => {
    expect(cachedArrivalRoadChance({ bakedEncounter: { name: "达瓦洛桑" }, destName: "雅江" })).toBe(ROAD_EVENT_SHARE);
  });

  it("格子没有预埋（预跑没跑成）也有机会：节点遭遇率乘 ROAD_EVENT_SHARE，不再是零", () => {
    const chance = cachedArrivalRoadChance({ bakedEncounter: null, destName: "雅江", luck: 5 });
    expect(chance).toBeCloseTo(0.35 * ROAD_EVENT_SHARE, 6);
    expect(cachedArrivalRoadChance({ bakedEncounter: null, destName: "锦官城", luck: 5 })).toBeCloseTo(0.4 * ROAD_EVENT_SHARE, 6);
  });

  it("气运抬概率与 rollEncounter 同口径，封顶 0.6", () => {
    expect(encounterChance("雅江", 8)).toBeCloseTo(0.38, 6);
    expect(encounterChance("雅江", 99)).toBe(0.6);
    expect(cachedArrivalRoadChance({ bakedEncounter: null, destName: "" })).toBe(0);
  });
});
