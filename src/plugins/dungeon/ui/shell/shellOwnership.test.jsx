// Devin Review #998 回归：
// 一、盛事开着时进村口大集内层再暂离，大集只撤自己的登记，盛事的两栏回来；
// 二、盛事里自动结算的打斗从点下到落账都锁战备，失败也会解锁；
// 三、仪程走完的盛事不再占着两栏。
import { afterEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { gameStore } from "../../../../store/gameStore.js";
import { sessionUiStore } from "../../../../store/sessionUiStore.js";
import { closeDungeonShell, dungeonShellStore, openDungeonShell } from "./shellStore.js";
import { buildWeddingConfig } from "../../rules/weddingFeast.js";
import { startCeremony } from "../../rules/ceremony.js";

vi.mock("../../../../store/gameStore.js", async (o) => { const a = await o(); return { ...a, useGameStore: (s) => s(a.gameStore.getState()) }; });
vi.mock("../../../../store/sessionUiStore.js", async (o) => { const a = await o(); return { ...a, useSessionUi: (s) => s(a.sessionUiStore.getState()) }; });
vi.mock("./shellStore.js", async (o) => { const a = await o(); return { ...a, useDungeonShell: (s) => s(a.dungeonShellStore.getState()) }; });

const { withFightLock, fightPending, lockedView, CeremonyRightColumn } = await import("./CeremonyShell.jsx");
const { CeremonyScreen } = await import("../screens/ceremony/CeremonyScreen.jsx");

const CFG = buildWeddingConfig({ id: "wedding_1", district: "鱼定村" });
const wedding = (status = "running") => ({ ...startCeremony(CFG, "wedding_1|seed", { startHour: 100, present: ["participant"] }), status, cast: { couple: ["阿甲", "阿乙"], guests: ["老孙"], district: "鱼定村" } });
const setWorld = (cer) => gameStore.setState({
  time: 100, room: { name: "鱼定村", npcs: [] }, inv: [], char: { money: 10, special: {}, hp: [100, 100], moveset: [{ id: "m" }] },
  varTree: { 世界: { 盛事: { wedding_1: cer } } }, companionState: {},
});

afterEach(() => { closeDungeonShell("*"); sessionUiStore.setState({ ceremonyOpenId: null, duelingNpc: null }); });

describe("外壳登记分主", () => {
  it("盛事在下、大集内层压在上面；大集撤掉自己那一份后，外壳回到盛事", () => {
    const cer = openDungeonShell({ mode: "ceremony", ceremonyId: "wedding_1", building: { id: "wedding_1", name: "成亲" }, actions: {} });
    openDungeonShell({ building: { dungeonId: "村口大集", name: "村口大集" }, actions: {} });
    expect(dungeonShellStore.getState().mode).toBe("map");
    closeDungeonShell();
    expect(dungeonShellStore.getState()).toMatchObject({ open: true, mode: "ceremony", ceremonyId: "wedding_1" });
    expect(sessionUiStore.getState().dungeonShell).toMatchObject({ mode: "ceremony" });
    closeDungeonShell(cer);
    expect(sessionUiStore.getState().dungeonShell).toBeNull();
  });

  it("盛事撤登记不会顺手撤掉地宫的", () => {
    openDungeonShell({ building: { dungeonId: "白塔地宫", name: "白塔地宫" }, actions: {} });
    closeDungeonShell("ceremony:wedding_1");
    expect(dungeonShellStore.getState()).toMatchObject({ open: true, mode: "map" });
  });
});

describe("盛事自动打斗锁战备", () => {
  it("点下到落账之间锁住，落账后解锁；开关写战局未了", async () => {
    setWorld(wedding());
    sessionUiStore.setState({ ceremonyOpenId: "wedding_1", ceremonyEntrance: "participant" });
    const owner = openDungeonShell({ mode: "ceremony", ceremonyId: "wedding_1", building: { id: "wedding_1", name: "成亲" }, actions: { handlers: {} } });
    let finish;
    const handlers = withFightLock({ handleFeudFight: () => new Promise((r) => { finish = r; }), handleVariantRite: () => "rite" }, owner);
    const pending = handlers.handleFeudFight("wedding_1");
    expect(dungeonShellStore.getState().fighting).toBe(true);
    expect(renderToStaticMarkup(createElement(CeremonyRightColumn, { renderGear: (lock) => (lock.inCombat ? "战备已锁" : "战备可改") }))).toContain("战局未了，脱身不得");
    expect(handlers.handleVariantRite()).toBe("rite");
    finish();
    await pending;
    await Promise.resolve();
    expect(dungeonShellStore.getState().fighting).toBe(false);
  });

  it("处理器抛错也解锁", () => {
    const owner = openDungeonShell({ mode: "ceremony", ceremonyId: "wedding_1", building: { id: "wedding_1", name: "成亲" }, actions: {} });
    const handlers = withFightLock({ handleClimaxFight: () => { throw new Error("坏账"); } }, owner);
    expect(() => handlers.handleClimaxFight("wedding_1")).toThrow("坏账");
    expect(dungeonShellStore.getState().fighting).toBe(false);
  });
});

describe("仪程走完的盛事", () => {
  it("中栏写已经散了，不再登记外壳", () => {
    setWorld(wedding("ended"));
    sessionUiStore.setState({ ceremonyOpenId: "wedding_1", ceremonyEntrance: "participant" });
    const html = renderToStaticMarkup(createElement(CeremonyScreen, { handlers: {} }));
    expect(html).toContain("这场盛事已经散了");
    expect(html).not.toContain("data-part=\"ceremony-bar\"");
  });
});

describe("复审：打斗锁不被绕开", () => {
  it("说书人没写完时再点一次开打，第二下作废，锁一直在；离席也走不了", async () => {
    setWorld(wedding());
    sessionUiStore.setState({ ceremonyOpenId: "wedding_1", ceremonyEntrance: "participant" });
    const owner = openDungeonShell({ mode: "ceremony", ceremonyId: "wedding_1", building: { id: "wedding_1", name: "成亲" }, actions: { handlers: {} } });
    let finish;
    const fight = vi.fn(() => new Promise((r) => { finish = r; }));
    const handlers = withFightLock({ handleBiwuChallenge: fight }, owner);
    const first = handlers.handleBiwuChallenge("wedding_1");
    expect(handlers.handleBiwuChallenge("wedding_1")).toBeUndefined();
    expect(fight).toHaveBeenCalledTimes(1);
    await Promise.resolve();
    expect(dungeonShellStore.getState().fighting).toBe(true);
    expect(fightPending(owner)).toBe(true);
    finish();
    await first;
    await Promise.resolve();
    expect(dungeonShellStore.getState().fighting).toBe(false);
    expect(fightPending(owner)).toBe(false);
  });
});

describe("复审（PR 998）：比武挑战在打斗未落账时置灰", () => {
  it("原本可挑战（challenge 为 null）时写成等待；原有拦阻原因照留；已赢的不动", () => {
    expect(lockedView({ actions: { biwu: { challenge: null } } }).actions.biwu.challenge).toBe("这一场还没打完");
    expect(lockedView({ actions: { biwu: { challenge: "已守满三擂" } } }).actions.biwu.challenge).toBe("已守满三擂");
    expect(lockedView({ actions: { biwu: { won: true, challenge: null } } }).actions.biwu).toEqual({ won: true, challenge: null });
  });
});

