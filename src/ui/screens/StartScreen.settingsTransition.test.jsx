// @vitest-environment jsdom
// 首页 ⇄ 设置转场：点「设置」后首页进入离场态（菜单收起、不再响应），回到首页时按来源播入场。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../copy/loadCopy.js", () => ({ loadCopy: () => "（文案桩）" }));
vi.mock("./YuanDuoduoLiveStage.jsx", () => ({ default: () => null }));
vi.mock("./YuweiTavernLiveStage.jsx", () => ({ default: () => null }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let StartScreen, host, root;
const props = () => ({
  onStart: vi.fn(), onLoadSlot: vi.fn(), onOpenSettings: vi.fn(), onOpenCardImport: vi.fn(),
  onQuickBattle: vi.fn(), onTavernSim: vi.fn(), onExit: vi.fn(),
});
const rootEl = () => host.querySelector(".start-screen-root");
const menuButton = (label) => [...host.querySelectorAll(".start-screen-menu-item")]
  .find((b) => b.querySelector(".start-screen-menu-label")?.textContent === label);

beforeEach(async () => {
  window.localStorage.clear();
  window.localStorage.setItem("qucuo.entryLang", "zh");
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  vi.spyOn(console, "error").mockImplementation(() => {});
  StartScreen = (await import("./StartScreen.jsx")).default;
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});

describe("首页 ⇄ 设置转场", () => {
  it("点设置：进入离场态并立刻通知外层；离场中再点不重复触发", () => {
    const p = props();
    act(() => root.render(<StartScreen {...p} />));
    expect(rootEl().hasAttribute("data-leaving")).toBe(false);
    act(() => menuButton("设置").click());
    expect(rootEl().getAttribute("data-leaving")).toBe("settings");
    expect(rootEl().getAttribute("aria-busy")).toBe("true");
    expect(p.onOpenSettings).toHaveBeenCalledTimes(1);
    act(() => menuButton("设置").click());
    expect(p.onOpenSettings).toHaveBeenCalledTimes(1);
  });

  it("其余菜单项不触发离场态", () => {
    const p = props();
    act(() => root.render(<StartScreen {...p} />));
    act(() => menuButton("开始游戏").click());
    expect(p.onStart).toHaveBeenCalledTimes(1);
    expect(rootEl().hasAttribute("data-leaving")).toBe(false);
  });

  it("从设置回来：根节点带 data-enter=settings；普通进入不带", () => {
    act(() => root.render(<StartScreen {...props()} enterFrom="settings" />));
    expect(rootEl().getAttribute("data-enter")).toBe("settings");
    act(() => root.render(<StartScreen {...props()} />));
    expect(rootEl().hasAttribute("data-enter")).toBe(false);
  });
});
