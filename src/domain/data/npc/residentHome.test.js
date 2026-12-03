import { describe, it, expect } from "vitest";
import { getResidentNpcs, getAllResidentNpcNames } from "./residentNpcs.js";
import { residentNpcRule } from "../../rules/npc/rules.js";
import { WANDERING_OCS } from "../../rules/npc/ocWander.js";

const fakeImported = {
  getImportedResidentNames: () => [],
  getImportedRevision: () => 0,
  listImportedForDistrict: () => [],
  getImportedForDistrict: () => [],
};
function roomNpcNames(district, companionState = {}) {
  const state = { room: { name: district, npcs: [] }, time: 240, questProgress: {}, flags: [], char: { special: { 气运: 5 } }, varTree: { 世界: {} } };
  const result = residentNpcRule.run(state, { importedRegistry: fakeImported, roomMap: {}, companionState });
  return (result?.changes?.room ? result.changes.room(state.room).npcs || [] : []).map((n) => n.name);
}

describe("OC homeDistrict 驻场", () => {
  it("元朵朵驻场鱼定村，锦官城无她", () => {
    expect(getResidentNpcs("鱼定村").some((n) => n.name === "元朵朵")).toBe(true);
    expect(getResidentNpcs("锦官城").some((n) => n.name === "元朵朵")).toBe(false);
    expect(getAllResidentNpcNames().has("元朵朵")).toBe(true);
  });
});

describe("陈狐飞、福贵驻场锦官城", () => {
  it.each(["陈狐飞", "福贵"])("%s 进锦官城驻场名单、房间重建真刷出，不在游走池、他处不现", (name) => {
    expect(getResidentNpcs("锦官城").some((n) => n.name === name)).toBe(true);
    expect(getAllResidentNpcNames().has(name)).toBe(true);
    expect(WANDERING_OCS.some((a) => a.name === name)).toBe(false);
    expect(roomNpcNames("锦官城")).toContain(name);
    expect(roomNpcNames("鱼定村")).not.toContain(name);
    expect(roomNpcNames("天都镇")).not.toContain(name);
  });
});
