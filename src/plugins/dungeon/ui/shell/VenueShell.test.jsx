// C5 / K3 后半：跑马会期与厨艺大赛接进副本外壳——3×3 会场分区图、会期或赛程、计量条与能办的事，退出即暂离。
import { afterEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { gameStore } from "../../../../store/gameStore.js";
import { closeDungeonShell, openDungeonShell } from "./shellStore.js";
import { cookoffShellViewOf, paomaShellViewOf } from "./venueShellView.js";
import { tickPaomaFair, fairEnter } from "../../rules/paomaFair.js";
import { buildCookoffConfig } from "../../rules/cookoffContest.js";
import { startCeremony } from "../../rules/ceremony.js";

vi.mock("../../../../store/gameStore.js", async (o) => { const a = await o(); return { ...a, useGameStore: (s) => s(a.gameStore.getState()) }; });
vi.mock("./shellStore.js", async (o) => { const a = await o(); return { ...a, useDungeonShell: (s) => s(a.dungeonShellStore.getState()) }; });
const { DungeonLeftColumn, DungeonRightColumn } = await import("./DungeonShell.jsx");

const FAIR_T = 648 + 8;
const fairState = (entered = false) => {
  let pf = tickPaomaFair({}, { time: FAIR_T, roomName: "后山平台" });
  if (entered) pf = fairEnter(pf, { time: FAIR_T, roomName: "后山平台", entrance: "participant" }).paomaFestival;
  return { time: FAIR_T, room: { name: "后山平台", npcs: [] }, paomaFestival: pf, varTree: {}, companionState: {}, inv: [], char: { hp: [100, 100] } };
};
const cookState = () => {
  const id = "cookoff_jinguan_30";
  const cur = { ...startCeremony(buildCookoffConfig("jinguan", { id }), `${id}|seed`, { startHour: 720, present: ["participant"] }), cast: { kind: "cookoff", cityKey: "jinguan", district: "锦官城", judges: ["裴九江"], opponents: ["甲厨", "乙厨"], dishSeqMark: 0 } };
  return { id, state: { time: 721, room: { name: "锦官城", npcs: [] }, varTree: { 世界: { 盛事: { [id]: cur } } }, companionState: {}, inv: [], char: { hp: [100, 100] } } };
};
afterEach(() => closeDungeonShell("*"));

describe("跑马会期视图", () => {
  it("会期开张时出视图：3×3 分区图、开集段、人气秩序两条计量，退出即暂离", () => {
    const v = paomaShellViewOf(fairState());
    expect(v.meta).toMatchObject({ kind: "venue", venueKind: "paoma", district: "后山平台" });
    expect(v.map.kind).toBe("zones");
    expect(v.map.cells.length).toBeLessThanOrEqual(9);
    expect(v.map.cells.map((c) => c.name)).toContain("茶马大集");
    expect(v.events.title).toBe("开集");
    expect(v.events.gauges.map((g) => g.n)).toEqual(["人气", "秩序"]);
    expect(v.exitPolicy.mode).toBe("pause");
    expect(v.entered).toBe(false);
  });

  it("进场后：你在的那格标出来，仪程与看客能做的事列出并写明为什么办不了", () => {
    const v = paomaShellViewOf(fairState(true));
    expect(v.entered).toBe(true);
    expect(v.map.cells.some((c) => c.here)).toBe(true);
    expect(v.events.items.map((i) => i.label)).toEqual(expect.arrayContaining(["立彩门", "验马", "捧场"]));
    expect(v.events.items.find((i) => i.label === "验马").block).toBeTruthy();
  });

  it("会期没开张时没有视图", () => {
    expect(paomaShellViewOf({ ...fairState(), time: 0, paomaFestival: {} })).toBeNull();
  });
});

describe("厨艺大赛视图", () => {
  it("三场赛程、评委与对手、礼数水准两条计量、呈菜写明为什么办不了", () => {
    const { id, state } = cookState();
    const v = cookoffShellViewOf(state, id);
    expect(v.meta).toMatchObject({ venueKind: "cookoff", district: "锦官城" });
    expect(v.events.rite.map((r) => r.label)).toEqual(["初赛", "正赛", "决赛"]);
    expect(v.people.here.map((p) => p.tag)).toEqual(["评委", "对手", "对手"]);
    expect(v.events.gauges.map((g) => g.n)).toEqual(["礼数", "水准"]);
    expect(v.events.items[0].block).toContain("参赛菜");
  });
});

describe("会场外壳两栏", () => {
  it("跑马会期：左栏分区图，右栏开关写「暂离」、入口三选一", () => {
    gameStore.setState(fairState());
    openDungeonShell({ mode: "venue", venueKind: "paoma", ceremonyId: "paoma_1", building: { id: "paoma_1", name: "跑马会期" }, actions: { handlers: {} } });
    const left = renderToStaticMarkup(createElement(DungeonLeftColumn));
    expect(left).toContain("会场分区");
    expect(left).toContain("茶马大集");
    const right = renderToStaticMarkup(createElement(DungeonRightColumn, { renderGear: () => null }));
    expect(right).toContain(">暂离<");
    expect(right).toContain("以看客身份进场");
  });

  it("厨艺大赛：右栏有赛程与呈菜按钮", () => {
    const { id, state } = cookState();
    gameStore.setState(state);
    openDungeonShell({ mode: "venue", venueKind: "cookoff", ceremonyId: id, building: { id, name: "厨艺大赛" }, actions: { handlers: {} } });
    const right = renderToStaticMarkup(createElement(DungeonRightColumn, { renderGear: () => null }));
    expect(right).toContain("初赛呈菜");
    expect(right).toContain("赛程");
  });
});
