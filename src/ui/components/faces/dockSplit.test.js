import { describe, expect, it } from "vitest";
import { LEFT_DOCK_MODULES, RIGHT_DOCK_MODULES, makeDockSplit } from "./dockSplit.js";

// 底座模块钉底、列表占满上方；两类都有才分，按面内原顺序。
describe("makeDockSplit", () => {
  const right = makeDockSplit(RIGHT_DOCK_MODULES);
  const left = makeDockSplit(LEFT_DOCK_MODULES);

  it("右栏各面：底座（七维 / 临阵招式 / 装备 / 旁白卡）在下，其余在上", () => {
    expect(right({}, ["profile", "equipmentBonus", "attributes"])).toEqual({ top: ["profile", "equipmentBonus"], bottom: ["attributes"] });
    expect(right({}, ["skills", "combatMoves"])).toEqual({ top: ["skills"], bottom: ["combatMoves"] });
    expect(right({}, ["equipment", "inventory"])).toEqual({ top: ["inventory"], bottom: ["equipment"] });
    expect(right({}, ["team", "narrator"])).toEqual({ top: ["team"], bottom: ["narrator"] });
  });

  it("只有一个模块或只有底座、只有列表的面不分", () => {
    for (const modules of [["quest"], ["itinerary"], ["jianghu"], ["attributes"], ["narrator", "equipment"], []]) {
      expect(right({}, modules)).toBeNull();
    }
  });

  it("左栏：人物面与此地面都分", () => {
    expect(left({}, ["npcs", "buildings", "innerMap"])).toEqual({ top: ["npcs"], bottom: ["buildings", "innerMap"] });
    expect(left({}, ["location", "exits", "outerMap"])).toEqual({ top: ["location", "exits"], bottom: ["outerMap"] });
  });
});
