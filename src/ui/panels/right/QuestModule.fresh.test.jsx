// @vitest-environment jsdom
// 任务面红点：任务面真在眼前时，把新的一段记成已看（面标签的点随之消），这一眼里的新卡片留一粒点；
// 手机上右栏没切到时不算看过。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import QuestModule from "./QuestModule.jsx";
import { gameStore } from "../../../store/gameStore.js";
import { activitySeenStore } from "../../../store/activitySeenStore.js";

vi.mock("../../../copy/loadCopy.js", () => ({ loadCopy: () => "（文案桩）" }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host, root;
const QP = { snow_leopard_quest: { status: "active", currentStageIndex: 0 } };
const mount = (props) => act(() => root.render(<QuestModule questProgress={QP} flags={[]} {...props} />));
const freshDots = () => host.querySelectorAll(".quest-card-fresh").length;

beforeEach(() => {
  activitySeenStore.setState({ keys: [] });
  act(() => gameStore.setState({ room: { name: "鱼定村" }, innerRoomName: "村口", varTree: {}, questProgress: QP, inv: [], char: {} }));
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); });

describe("任务面新进展", () => {
  it("打开即记已看，新卡片标题后留一粒朱砂；再推进一段又亮", () => {
    mount();
    expect(activitySeenStore.getState().keys).toEqual(["quest:snow_leopard_quest:0"]);
    expect(freshDots()).toBe(1);
    expect(host.querySelector(".quest-card-fresh").getAttribute("aria-label")).toBe("新进展");
    act(() => root.render(<QuestModule questProgress={{ snow_leopard_quest: { status: "active", currentStageIndex: 1 } }} flags={[]} />));
    expect(activitySeenStore.getState().keys).toContain("quest:snow_leopard_quest:1");
  });

  it("已看过的不打点；手机上右栏没切到时不算看过", () => {
    activitySeenStore.setState({ keys: ["quest:snow_leopard_quest:0"] });
    mount();
    expect(freshDots()).toBe(0);
    activitySeenStore.setState({ keys: [] });
    act(() => root.unmount());
    root = createRoot(host);
    mount({ isMobile: true, mobileColumn: "center" });
    expect(activitySeenStore.getState().keys).toEqual([]);
    expect(freshDots()).toBe(0);
  });

  it("任务列表切在「行程」页签时，新进展不算看过；切回「任务」才记", () => {
    mount();
    const tab = (name) => [...host.querySelectorAll('[role="tab"]')].find((b) => b.textContent.startsWith(name));
    act(() => tab("行程").click());
    act(() => root.render(<QuestModule questProgress={{ snow_leopard_quest: { status: "active", currentStageIndex: 1 } }} flags={[]} />));
    expect(activitySeenStore.getState().keys).not.toContain("quest:snow_leopard_quest:1");
    act(() => tab("任务").click());
    expect(activitySeenStore.getState().keys).toContain("quest:snow_leopard_quest:1");
  });
});
