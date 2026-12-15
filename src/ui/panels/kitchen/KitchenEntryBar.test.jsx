// @vitest-environment jsdom
// 厨房直达入口条：前屋露出厨房与借灶按钮；地宫外壳接管时（sessionUiStore.dungeonShell）整条隐藏，
// 存档槽里带着未续探的地宫不算。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import KitchenEntryBar from "./KitchenEntryBar.jsx";
import { gameStore } from "../../../store/gameStore.js";
import { sessionUiStore } from "../../../store/sessionUiStore.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// jsdom 下文案加载器改从仓库相对路径读同一份文案。
vi.mock("../../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});

let host, root;
beforeEach(() => {
  host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host);
  gameStore.setState({ room: { name: "鱼定村", npcs: [] }, innerRoomName: "老孙饭馆", char: { money: 20 }, inv: [], varTree: {}, flags: [], questProgress: {} });
});
afterEach(() => {
  act(() => root.unmount()); host.remove();
  sessionUiStore.setState({ dungeonShell: null });
});

describe("厨房直达入口条", () => {
  it("前屋露出厨房与借灶按钮", () => {
    act(() => root.render(<KitchenEntryBar />));
    expect(host.textContent).toContain("老孙饭馆·灶房");
    expect(host.textContent).toContain("付 10 两借灶做菜");
  });
  it("地宫共屏期间整条隐藏，外壳撤走后恢复", () => {
    act(() => root.render(<KitchenEntryBar />));
    act(() => { sessionUiStore.setState({ dungeonShell: { id: "duanan_post", name: "断鞍古驿", mode: "map" } }); });
    expect(host.textContent).toBe("");
    act(() => { sessionUiStore.setState({ dungeonShell: null }); });
    expect(host.textContent).toContain("老孙饭馆·灶房");
  });
});
