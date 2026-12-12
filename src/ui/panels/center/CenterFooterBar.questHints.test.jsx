// @vitest-environment jsdom
// 任务介绍一键收起（小狐狸实测：手机上三条介绍占掉半屏正文）：顶上贴一条把手，点了整块折起，
// 再点展开；收起状态记在本地；收起后冒出新提示仍收着，只在把手上标「新」。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sessionUiStore } from "../../../store/sessionUiStore.js";
import { gameStore } from "../../../store/gameStore.js";

vi.mock("../../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});
const { default: CenterFooterBar } = await import("./CenterFooterBar.jsx");
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const entry = (id, title, hint) => ({ quest: { id, title, hintOnly: true }, stage: { id: `${id}_s1`, playerHint: hint } });
const quests = [entry("q1", "收复雪豹", "留心青石上那头前爪带伤的雪豹。"), entry("q2", "溪边借灶", "去村口看看局势。")];
const render = (root, list) => act(() => root.render(
  <CenterFooterBar ui={{ availableQuestsHere: list, inputRef: { current: null }, composingRef: { current: false } }}
    turn={{ act: () => {}, onKey: () => {}, submit: () => {} }}
    handlers={{ questPanel: { triggerQuestFromPanel: () => {}, triggerQuestChoice: () => {} }, screenHandlers: { handleCollectGround: () => {} } }} />,
));

let host; let root;
beforeEach(() => {
  host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host);
  act(() => sessionUiStore.setState({ questHintsCollapsed: null, nsfwOn: false }));
  act(() => gameStore.setState({ room: { name: "鱼定村", npcs: [] }, innerRoomName: null, companionState: {}, inv: [], varTree: {} }));
});
afterEach(() => { act(() => root.unmount()); host.remove(); });

describe("任务介绍一键收起", () => {
  it("把手贴在介绍顶上：点了收起、再点展开，收起状态写进本地", () => {
    render(root, quests);
    const wrap = host.querySelector('[data-part="quest-hints"]');
    const toggle = wrap.querySelector(".footer-hint-toggle");
    expect(wrap.dataset.collapsed).toBe("false");
    expect(toggle.textContent).toContain("收起");
    act(() => toggle.click());
    expect(wrap.dataset.collapsed).toBe("true");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(toggle.textContent).toContain("任务提示 2 条");
    expect(toggle.textContent).toContain("展开");
    expect(globalThis.localStorage.getItem("qucuo_quest_hints_collapsed")).toBeTruthy();
    act(() => toggle.click());
    expect(wrap.dataset.collapsed).toBe("false");
    expect(globalThis.localStorage.getItem("qucuo_quest_hints_collapsed")).toBeNull();
  });

  it("收起后冒出新提示仍收着，把手上标「新」", () => {
    render(root, quests);
    act(() => host.querySelector(".footer-hint-toggle").click());
    expect(host.querySelector(".footer-hint-new")).toBeNull();
    render(root, [...quests, entry("q3", "茶里的破绽", "留心听马帮说话。")]);
    expect(host.querySelector('[data-part="quest-hints"]').dataset.collapsed).toBe("true");
    expect(host.querySelector(".footer-hint-new")).not.toBeNull();
    expect(host.querySelector(".footer-hint-toggle").textContent).toContain("任务提示 3 条");
  });

  it("没有任务介绍时不占位", () => {
    render(root, []);
    expect(host.querySelector('[data-part="quest-hints"]')).toBeNull();
  });
});
