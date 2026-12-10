// 副本三栏外壳渲染（C3）：右栏顶开关按副本性质写「退出 / 暂离」，交手中置灰并写「战局未了」；
// 战备段默认折叠、交手中盖封存印；左栏两段人物与迷雾图。服务端渲染读不到 zustand 的后续写入，两个钩子直接读存储当下的值。
import { afterEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { gameStore } from "../../../../store/gameStore.js";
import { dungeonShellStore, openDungeonShell, closeDungeonShell } from "./shellStore.js";
import { sessionUiStore } from "../../../../store/sessionUiStore.js";
import { startMapRun } from "../../rules/mapRun.js";

vi.mock("../../../../store/gameStore.js", async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, useGameStore: (sel) => sel(actual.gameStore.getState()) };
});
vi.mock("./shellStore.js", async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, useDungeonShell: (sel) => sel(actual.dungeonShellStore.getState()) };
});

const { DungeonLeftColumn, DungeonRightColumn } = await import("./DungeonShell.jsx");
const CHAR = { hp: [100, 100], money: 50, special: {} };
const enter = (run) => {
  gameStore.setState({ dungeonRun: { active: run, worlds: {} }, room: { name: "打箭炉" }, companionState: { a: { unlocked: true, active: true, label: "荆棘" } }, inv: [], skills: [{ name: "霜天落雪剑", active: true, moveType: "攻击" }, { name: "铁布衫", active: true, moveType: "防御" }] });
  openDungeonShell({ building: { dungeonId: run.districtKey, name: run.displayName }, actions: {} });
};

afterEach(() => closeDungeonShell("*"));

describe("副本三栏外壳", () => {
  it("登记后会话里有接管标记，交还后清掉", () => {
    enter(startMapRun("白塔地宫", "s0", { char: CHAR }));
    expect(sessionUiStore.getState().dungeonShell).toMatchObject({ id: "白塔地宫" });
    expect(dungeonShellStore.getState().open).toBe(true);
    closeDungeonShell();
    expect(sessionUiStore.getState().dungeonShell).toBeNull();
  });

  it("地宫：开关写「当前 某地 退出」，战备默认折叠，事件段写当前所在", () => {
    const run = startMapRun("白塔地宫", "s1", { char: CHAR });
    enter(run);
    const html = renderToStaticMarkup(createElement(DungeonRightColumn, { renderGear: () => createElement("div", null, "整备模块") }));
    expect(html).toContain("当前");
    expect(html).toContain(">退出<");
    expect(html).toContain("战备");
    expect(html).toContain("荆棘出战 · 霜天落雪剑");
    expect(html).not.toContain("整备模块");
    expect(html).toContain(run.current);
  });

  it("村口大集：开关写「暂离」", () => {
    enter(startMapRun("村口大集", "s2", { char: CHAR }));
    const html = renderToStaticMarkup(createElement(DungeonRightColumn, { renderGear: () => null }));
    expect(html).toContain(">暂离<");
    expect(html).toContain("暂离后进度保留");
  });

  it("交手中：开关置灰写「战局未了，脱身不得」，战备抬头盖封存印", () => {
    const run = startMapRun("白塔地宫", "s3", { char: CHAR });
    enter({ ...run, status: "combat", activeBattle: { npc: { name: "守塔首座·罗布桑", hp: [60, 80] } } });
    const html = renderToStaticMarkup(createElement(DungeonRightColumn, { renderGear: () => null }));
    expect(html).toContain("战局未了，脱身不得");
    expect(html).toMatch(/class="dsh-switch-exit" disabled=""/);
    expect(html).toContain("dsh-seal");
    expect(html).toContain("守塔首座·罗布桑");
  });

  it("左栏：当前同处 / 随行同伴两段，下面是迷雾图与出口", () => {
    enter(startMapRun("白塔地宫", "s4", { char: CHAR }));
    const html = renderToStaticMarkup(createElement(DungeonLeftColumn));
    expect(html).toContain("当前同处");
    expect(html).toContain("随行同伴");
    expect(html).toContain("荆棘");
    expect(html).toContain("dungeon-map-fog");
    expect(html).toContain("data-part=\"room-exits\"");
    expect(html).toContain("dungeon-map-cross");
    expect(html).toContain(">你<");
    expect(html).not.toContain("data-part=\"room-actions\"");
  });
});
