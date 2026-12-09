// C4：红白喜事收编进副本三栏外壳。盛事不再弹全屏窗；左栏主家宾客与会场图，右栏顶开关写「暂离」、
// 事件段摆仪程钟与场面礼数；掌勺入口「暂离去灶台」开灶后交还三栏，再进时仪程接着走。
import { afterEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { gameStore } from "../../../../store/gameStore.js";
import { sessionUiStore } from "../../../../store/sessionUiStore.js";
import { closeDungeonShell, dungeonShellStore, openDungeonShell } from "./shellStore.js";
import { ceremonyShellViewOf } from "./ceremonyShellView.js";
import { buildWeddingConfig } from "../../rules/weddingFeast.js";
import { advanceCeremonyClock, startCeremony } from "../../rules/ceremony.js";

vi.mock("../../../../store/gameStore.js", async (o) => { const a = await o(); return { ...a, useGameStore: (s) => s(a.gameStore.getState()) }; });
vi.mock("../../../../store/sessionUiStore.js", async (o) => { const a = await o(); return { ...a, useSessionUi: (s) => s(a.sessionUiStore.getState()) }; });
vi.mock("./shellStore.js", async (o) => { const a = await o(); return { ...a, useDungeonShell: (s) => s(a.dungeonShellStore.getState()) }; });

const { DungeonLeftColumn, DungeonRightColumn } = await import("./DungeonShell.jsx");
const { CeremonyScreen } = await import("../screens/ceremony/CeremonyScreen.jsx");

const CFG = buildWeddingConfig({ id: "wedding_1", district: "鱼定村" });
const wedding = () => ({ ...startCeremony(CFG, "wedding_1|seed", { startHour: 100, present: ["participant"] }), cast: { couple: ["阿甲", "阿乙"], guests: ["老孙"], district: "鱼定村" } });
const STATE = (cer = wedding()) => ({
  time: 100, room: { name: "鱼定村", npcs: [] }, inv: [], char: { money: 10, special: {}, hp: [100, 100], moveset: [{ id: "m" }] },
  varTree: { 世界: { 盛事: { wedding_1: cer } } },
  companionState: { a: { unlocked: true, active: true, label: "荆棘" } },
});
const enter = (state = STATE(), entrance = "participant", handlers = {}) => {
  gameStore.setState(state);
  sessionUiStore.setState({ ceremonyOpenId: "wedding_1", ceremonyEntrance: entrance, duelingNpc: null, forcedDuelNpc: null });
  openDungeonShell({ mode: "ceremony", ceremonyId: "wedding_1", building: { id: "wedding_1", name: "成亲" }, actions: { handlers, onPause: () => sessionUiStore.setState({ ceremonyOpenId: null }) } });
};

afterEach(() => { closeDungeonShell("*"); sessionUiStore.setState({ ceremonyOpenId: null, duelingNpc: null }); });

describe("ceremonyShellViewOf", () => {
  it("开放会场：退出即暂离，后果写会场、时辰、下厨；人物分新人与宾客；计量是场面与礼数", () => {
    const v = ceremonyShellViewOf(STATE(), "wedding_1");
    expect(v.meta.kind).toBe("venue");
    expect(v.exitPolicy).toMatchObject({ mode: "pause", inCombat: false, canLeaveHere: true });
    expect(v.exitPolicy.consequences.map((l) => l.k)).toEqual(["会场", "时辰", "下厨"]);
    expect(v.people.here.map((p) => [p.name, p.tag])).toEqual([["阿甲", "新人"], ["阿乙", "新人"], ["老孙", "宾客"]]);
    expect(v.people.party).toEqual([{ name: "荆棘", tag: "出战" }]);
    expect(v.events.gauges.map((g) => g.n)).toEqual(["场面", "礼数"]);
    expect(v.events.title).toBe("说亲");
  });

  it("切磋屏开着算交手中：退出锁住", () => {
    expect(ceremonyShellViewOf(STATE(), "wedding_1", { inCombat: true }).exitPolicy.inCombat).toBe(true);
  });

  it("盛事散了就不接管", () => {
    expect(ceremonyShellViewOf(STATE(), "没这场")).toBeNull();
  });
});

describe("盛事外壳两栏", () => {
  it("左栏：主家宾客两段与 13×13 会场图、三入口页签", () => {
    enter();
    const html = renderToStaticMarkup(createElement(DungeonLeftColumn));
    expect(html).toContain("当前同处");
    expect(html).toContain("阿甲");
    expect(html).toContain("cm-grid");
    expect(html).toContain("三入口视角");
  });

  it("右栏：开关写「暂离」，事件段有仪程钟与场面礼数；掌勺入口按钮写「暂离去灶台」", () => {
    enter(STATE(), "artisan");
    const html = renderToStaticMarkup(createElement(DungeonRightColumn, { renderGear: () => null }));
    expect(html).toContain(">暂离<");
    expect(html).toContain("仪程钟");
    expect(html).toContain("场面");
    expect(html).toContain("礼数");
    expect(html).toContain("暂离去灶台");
  });

  it("交手中：开关置灰写战局未了", () => {
    enter();
    sessionUiStore.setState({ duelingNpc: { name: "债主" } });
    const html = renderToStaticMarkup(createElement(DungeonRightColumn, { renderGear: () => null }));
    expect(html).toContain("战局未了，脱身不得");
  });
});

describe("盛事屏不再弹窗", () => {
  it("中栏只出一条所在与仪程条，不挂 ModalShell", () => {
    enter();
    const html = renderToStaticMarkup(createElement(CeremonyScreen, { handlers: {} }));
    expect(html).toContain("data-part=\"ceremony-bar\"");
    expect(html).not.toContain("ui-modal");
    expect(html).toContain("说亲");
  });

  it("暂离再进：仪程状态在世界账里接着走，再开时外壳读到的是推进后的那一段", () => {
    const moved = { ...wedding(), ...advanceCeremonyClock(CFG, wedding(), 5) };
    const before = ceremonyShellViewOf(STATE(), "wedding_1");
    const after = ceremonyShellViewOf({ ...STATE(moved), time: 105 }, "wedding_1");
    expect(before.events.title).toBe("说亲");
    expect(after.events.title).not.toBe("说亲");
    expect(dungeonShellStore.getState().open).toBe(false);
  });
});
