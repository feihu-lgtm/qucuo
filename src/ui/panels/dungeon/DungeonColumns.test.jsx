// 副本三栏接管的主干一侧（C3）：没进副本时左右栏原样透传；战备三模块接 dungeonLock 后，
// 副本里不许派人留守、不许突破，交手中换装与上阵也锁住。
import { afterEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { sessionUiStore } from "../../../store/sessionUiStore.js";

vi.mock("../../../store/sessionUiStore.js", async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, useSessionUi: (sel) => sel(actual.sessionUiStore.getState()) };
});

const { DungeonLeftColumn, DungeonRightColumn, DungeonGear } = await import("./DungeonColumns.jsx");
const SkillsModule = (await import("../right/SkillsModule.jsx")).default;
const EquipmentModule = (await import("../right/EquipmentModule.jsx")).default;

afterEach(() => sessionUiStore.setState({ dungeonShell: null }));

const child = createElement("div", { "data-testid": "outer" }, "外层栏");

describe("副本三栏接管（主干一侧）", () => {
  it("没进副本：左右栏原样透传", () => {
    expect(renderToStaticMarkup(createElement(DungeonLeftColumn, null, child))).toContain("外层栏");
    expect(renderToStaticMarkup(createElement(DungeonRightColumn, { moduleProps: {} }, child))).toContain("外层栏");
  });

  it("进了副本但外壳还在懒加载：先显示原栏，不留空白", () => {
    sessionUiStore.setState({ dungeonShell: { id: "白塔地宫", name: "白塔地宫" } });
    expect(renderToStaticMarkup(createElement(DungeonLeftColumn, null, child))).toContain("外层栏");
  });

  it("战备段：交手中标锁，装备一点不动", () => {
    const setInv = vi.fn();
    const inv = [{ id: "w1", name: "降魔杵", category: "weapon", quality: "蓝", equipped: true }];
    const html = renderToStaticMarkup(createElement(DungeonGear, { moduleProps: { inv, setInv, skills: [], setSkills: () => {}, inspectItem: () => {}, companionState: {} }, lock: { active: true, inCombat: true } }));
    expect(html).toContain("data-locked=\"true\"");
    const tree = EquipmentModule({ inv, setInv, dungeonLock: { active: true, inCombat: true } });
    const find = (n) => (n?.props?.className === "equip-slot" ? n : [].concat(n?.props?.children || []).flat().map(find).find(Boolean));
    expect(find(tree)).toBeTruthy();
    find(tree).props.onClick();
    expect(setInv).not.toHaveBeenCalled();
  });

  it("武学：副本里突破按钮锁住并写明缘由", () => {
    const skills = [{ id: "s1", name: "霜天落雪剑", quality: "橙", stage: "小成", type: "招式", moveType: "攻击", active: true }];
    const html = renderToStaticMarkup(createElement(SkillsModule, { skills, setSkills: () => {}, inspectItem: () => {}, pot: 9999, breakthroughSkill: () => {}, dungeonLock: { active: true, inCombat: false } }));
    expect(html).not.toContain("交手中换不了武学");
    const fighting = renderToStaticMarkup(createElement(SkillsModule, { skills, setSkills: () => {}, inspectItem: () => {}, pot: 9999, breakthroughSkill: () => {}, dungeonLock: { active: true, inCombat: true } }));
    expect(fighting).toContain("交手中换不了武学");
  });
});
