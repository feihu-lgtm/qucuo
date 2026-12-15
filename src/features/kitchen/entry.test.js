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

  it("溪边小屋的灶房与灶棚是同一口灶：两间屋都能起灶，从起居室直达灶房", () => {
    const state = { ...base(), innerRoomName: "起居室", inv: ["溪边小屋钥匙"], char: { money: 0 } };
    const home = () => kitchenEntriesAt(state).find((e) => e.building.id === "kitchen_xibian");
    expect(home()).toMatchObject({ here: false, enabled: true, cost: 0, targetRoom: "灶房", dir: "w" });
    expect(kitchenEntriesAt({ ...state, innerRoomName: "灶棚" }).find((e) => e.building.id === "kitchen_xibian")).toMatchObject({ here: true, enabled: true, dir: null });
    expect(kitchenEntriesAt({ ...state, innerRoomName: "灶棚" }).find((e) => e.building.id === "kitchen_xibian").label).toBe("起灶做菜");
  });

  it("敌对势力闭门时，已借下的厨房照样禁用，闭门原因盖过借灶资格", () => {
    const state = { ...base(), room: { name: "广汉" }, innerRoomName: "土地庙正殿·聚义堂",
      varTree: { 世界: { 借灶: { borrowed: { kitchen_gaibang_zhoupeng: { day: 1 } } }, 势力声誉: { 丐帮三星分舵: -60 } } } };
    const entry = kitchenEntriesAt(state).find((e) => e.building.id === "kitchen_gaibang_zhoupeng");
    expect(entry).toMatchObject({ enabled: false, cost: 0, reason: expect.stringContaining("破庙大灶不开门") });
    expect(kitchenEntriesAt({ ...state, innerRoomName: entry.targetRoom })[0]).toMatchObject({ here: true, enabled: false });
    state.varTree.世界.势力声誉.丐帮三星分舵 = 10;
    expect(kitchenEntriesAt(state).find((e) => e.building.id === "kitchen_gaibang_zhoupeng").enabled).toBe(true);
  });

  it("钱不够写明借灶条件，远处、灶前与副本中不摆另一口灶", () => {
    const state = base();
    expect(kitchenEntriesAt({ ...state, char: { money: 0 } })[0]).toMatchObject({ enabled: false, reason: expect.stringContaining("10 两") });
    expect(kitchenEntriesAt({ ...state, innerRoomName: "村口" })).toEqual([]);
    expect(kitchenEntriesAt({ ...state, varTree: { 世界: { 驻灶: { atStove: true } } } })).toEqual([]);
  });
});
