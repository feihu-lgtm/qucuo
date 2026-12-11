// @vitest-environment jsdom
// 设置关闭的时序：从首页进来的设置，外层先播退场，播完才真正关闭并回首页；
// 游戏内打开的设置照旧立即关闭。设置面板换成只带「关闭」按钮的桩。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OVERLAY, initializeUiOverlays, uiStore } from "../store/uiStore.js";

vi.mock("../copy/loadCopy.js", () => ({ loadCopy: () => "（文案桩）" }));
vi.mock("./screens/settingsTransition.js", async (importOriginal) => ({
  ...(await importOriginal()),
  loadSettingsPanel: async () => {
    const R = await import("react");
    return { default: ({ onClose }) => R.createElement("button", { className: "stub-close", onClick: onClose }, "关闭") };
  },
}));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let OverlayHost, host, root;
const settingsOpen = () => uiStore.getState().overlays.includes(OVERLAY.SETTINGS);
const ctx = () => ({ showSettings: true, dispatchCommand: (_k, fn) => fn() });
const flush = async () => { for (let i = 0; i < 5; i += 1) await act(async () => { await new Promise((r) => setTimeout(r, 0)); }); };

beforeEach(async () => {
  initializeUiOverlays([OVERLAY.SETTINGS]);
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  OverlayHost = (await import("./OverlayHost.jsx")).default;
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("设置关闭时序", () => {
  it("有 beforeCloseSettings：先交给外层，外层调 finish 后才关闭并回首页", async () => {
    let finish = null;
    const before = vi.fn((f) => { finish = f; });
    const onCloseInitial = vi.fn();
    await act(async () => root.render(<OverlayHost ctx={ctx()} apiReady={false} beforeCloseSettings={before} onCloseInitialSettings={onCloseInitial} />));
    await flush();
    act(() => host.querySelector(".stub-close").click());
    expect(before).toHaveBeenCalledTimes(1);
    expect(settingsOpen()).toBe(true);
    expect(onCloseInitial).not.toHaveBeenCalled();
    act(() => finish());
    expect(settingsOpen()).toBe(false);
    expect(onCloseInitial).toHaveBeenCalledTimes(1);
  });

  it("没有 beforeCloseSettings（游戏内打开）：立即关闭", async () => {
    const onCloseInitial = vi.fn();
    await act(async () => root.render(<OverlayHost ctx={ctx()} apiReady={false} onCloseInitialSettings={onCloseInitial} />));
    await flush();
    act(() => host.querySelector(".stub-close").click());
    expect(settingsOpen()).toBe(false);
    expect(onCloseInitial).toHaveBeenCalledTimes(1);
  });
});
