// @vitest-environment jsdom
// 雨中朵朵动态层：引擎用假对象注入，验视线回正的触发条件——鼠标离开窗口回正；触屏抬手不立即回正（由引擎计时）
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DuoduoRainLiveStage from "./DuoduoRainLiveStage.jsx";
import { duoduoRainLayoutForViewport } from "./duoduoRainStageLayout.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const PHONE = duoduoRainLayoutForViewport(390, 844);
let host, root, engines;
const fakeEngine = () => ({ setLayout: vi.fn(), setActive: vi.fn(), setVisible: vi.fn(), pointer: vi.fn(), lookAt: vi.fn(), leave: vi.fn(), dispose: vi.fn(), load: vi.fn() });
const factory = () => vi.fn(() => { const e = fakeEngine(); engines.push(e); return e; });
const flush = async () => { for (let i = 0; i < 5; i += 1) await act(async () => { await new Promise((r) => setTimeout(r, 0)); }); };
const out = (pointerType) => {
  const e = new MouseEvent("pointerout", { bubbles: true, relatedTarget: null });
  Object.defineProperty(e, "pointerType", { value: pointerType });
  act(() => document.body.dispatchEvent(e));
};

beforeEach(() => { engines = []; host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); vi.restoreAllMocks(); });

describe("雨中朵朵动态层：视线回正", () => {
  it("触屏抬手（无目标的 pointerout）不立即回正；鼠标离开窗口才回正", async () => {
    const createEngine = factory();
    act(() => root.render(<div className="start-screen-root"><DuoduoRainLiveStage layout={PHONE.layout} createEngine={createEngine} /></div>));
    await flush();
    expect(engines).toHaveLength(1);
    out("touch");
    out("pen");
    expect(engines[0].leave).not.toHaveBeenCalled();
    out("mouse");
    expect(engines[0].leave).toHaveBeenCalledTimes(1);
  });

  it("切走即释放引擎，不留监听：之后的鼠标离开不再打到旧引擎", async () => {
    const createEngine = factory();
    const render = (active) => act(() => root.render(<div className="start-screen-root"><DuoduoRainLiveStage active={active} layout={PHONE.layout} createEngine={createEngine} /></div>));
    render(true); await flush();
    render(false); await flush();
    expect(engines[0].dispose).toHaveBeenCalledTimes(1);
    out("mouse");
    expect(engines[0].leave).not.toHaveBeenCalled();
  });
});
