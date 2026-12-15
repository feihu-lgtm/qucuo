import { describe, expect, it } from "vitest";
import { kitchenEntriesAt } from "./entry.js";

const base = () => ({ room: { name: "鱼定村" }, innerRoomName: "老孙饭馆", char: { money: 20 }, inv: [], varTree: {}, flags: [], questProgress: {} });

describe("厨房入口发现", () => {
  it("前屋露出邻接后厨与借灶费，已借下则不再收费", () => {
    const state = base();
    const entry = kitchenEntriesAt(state).find((e) => e.building.id === "kitchen_laosun");
    expect(entry).toMatchObject({ here: false, enabled: true, cost: 10, label: "付 10 两借灶做菜" });
    expect(entry.dir).toBeTruthy();
    expect(kitchenEntriesAt({ ...state, innerRoomName: entry.targetRoom })[0]).toMatchObject({ here: true, dir: null });
    state.varTree = { 世界: { 借灶: { borrowed: { kitchen_laosun: { day: 1 } } } } };
    expect(kitchenEntriesAt(state)[0]).toMatchObject({ enabled: true, cost: 0 });
  });

  it("钱不够写明借灶条件，远处、灶前与副本中不摆另一口灶", () => {
    const state = base();
    expect(kitchenEntriesAt({ ...state, char: { money: 0 } })[0]).toMatchObject({ enabled: false, reason: expect.stringContaining("10 两") });
    expect(kitchenEntriesAt({ ...state, innerRoomName: "村口" })).toEqual([]);
    expect(kitchenEntriesAt({ ...state, varTree: { 世界: { 驻灶: { atStove: true } } } })).toEqual([]);
  });
});
