// @vitest-environment jsdom
// 首页余味酒楼夜窗动态层：降级、只在活跃时建引擎、切走即释放（零监听残留）、互动与可见性。
// 引擎用假对象注入，只验组件的生命周期契约；真实 WebGL 渲染在无头 Chromium 里另行实测（见 PR 说明）。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import YuweiTavernLiveStage, { isYuweiBackgroundTarget } from "./YuweiTavernLiveStage.jsx";
import { yuweiLayoutForViewport } from "./yuweiStageLayout.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const PHONE = yuweiLayoutForViewport(390, 844);
let host, root, restoreMatchMedia, engines;

const fakeEngine = () => ({ setLayout: vi.fn(), setActive: vi.fn(), setVisible: vi.fn(), pointer: vi.fn(), leave: vi.fn(), dispose: vi.fn(), load: vi.fn() });
const factory = (impl) => vi.fn((opts) => { const e = impl ? impl(opts) : fakeEngine(); if (e) engines.push({ e, opts }); return e; });
const stage = () => host.querySelector('[data-stage="yuwei"]');
const flush = async () => { for (let i = 0; i < 5; i += 1) await act(async () => { await new Promise((r) => setTimeout(r, 0)); }); };
const setReducedMotion = (on) => {
  const listeners = new Set();
  const mq = { matches: on, addEventListener: (_, f) => listeners.add(f), removeEventListener: (_, f) => listeners.delete(f) };
  const prev = window.matchMedia;
  window.matchMedia = vi.fn(() => mq);
  restoreMatchMedia = () => { window.matchMedia = prev; };
  return { flip(v) { mq.matches = v; listeners.forEach((f) => f()); } };
};
function mount(props) {
  act(() => root.render(
    <div className="start-screen-root">
      <div className="bg-hit" />
      <button type="button" className="menu-btn">开始游戏</button>
      <YuweiTavernLiveStage layout={PHONE.layout} {...props} />
    </div>,
  ));
}
const pointer = (type, target, x, y, pointerType = "mouse") => {
  const e = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y });
  Object.defineProperty(e, "pointerType", { value: pointerType });
  act(() => target.dispatchEvent(e));
};

beforeEach(() => {
  engines = [];
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function rect() {
    return this.dataset && this.dataset.stage === "yuwei"
      ? { left: 0, top: 0, right: 390, bottom: 844, width: 390, height: 844, x: 0, y: 0 }
      : { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0 };
  });
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  if (restoreMatchMedia) { restoreMatchMedia(); restoreMatchMedia = null; }
  Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
  vi.restoreAllMocks();
});

describe("降级", () => {
  it("没有 WebGL（默认引擎）：不建引擎，data-state=fallback，露出下面的静态底图", () => {
    mount({});
    expect(stage().dataset.state).toBe("fallback");
    expect(stage().dataset.ready).toBe("false");
    expect(stage().getAttribute("aria-hidden")).toBe("true");
    expect(stage().querySelector("canvas")).toBeNull();
  });
  it("减少动态效果：不建引擎；中途关掉立即恢复，中途打开立即释放", async () => {
    const rm = setReducedMotion(true);
    const create = factory();
    mount({ createEngine: create });
    expect(create).not.toHaveBeenCalled();
    expect(stage().dataset.state).toBe("reduced");
    act(() => rm.flip(false));
    expect(create).toHaveBeenCalledTimes(1);
    act(() => rm.flip(true));
    expect(engines[0].e.dispose).toHaveBeenCalledTimes(1);
    expect(stage().dataset.state).toBe("reduced");
  });
  it("上下文创建失败（引擎为 null）：下一拍转 fallback", async () => {
    mount({ createEngine: factory(() => null) });
    await flush();
    expect(stage().dataset.state).toBe("fallback");
  });
  it("运行中上下文丢失 / 资源失败（onFail）：释放引擎、回退静态底图、不再重建", async () => {
    const create = factory();
    mount({ createEngine: create });
    act(() => engines[0].opts.onReady());
    expect(stage().dataset.ready).toBe("true");
    act(() => engines[0].opts.onFail(new Error("webgl context lost")));
    expect(stage().dataset.state).toBe("fallback");
    expect(stage().dataset.ready).toBe("false");
    expect(engines[0].e.dispose).toHaveBeenCalledTimes(1);
    mount({ createEngine: create, active: false }); mount({ createEngine: create, active: true });
    expect(create).toHaveBeenCalledTimes(1);
  });
});

describe("只在活跃时运行，切走即释放", () => {
  it("active=false：不建引擎、不挂任何 document 监听", () => {
    const add = vi.spyOn(document, "addEventListener");
    const create = factory();
    mount({ createEngine: create, active: false });
    expect(create).not.toHaveBeenCalled();
    expect(add).not.toHaveBeenCalled();
    expect(stage().dataset.state).toBe("idle");
  });
  it("活跃：建引擎（带 BASE 与手机档）、报可见性与布局、开始加载；首帧就绪后 data-ready=true 才淡入", () => {
    const create = factory();
    mount({ createEngine: create, mobile: true });
    const { e, opts } = engines[0];
    expect(opts.host).toBe(stage());
    expect(opts.mobile).toBe(true);
    expect(typeof opts.base).toBe("string");
    expect(e.setActive).toHaveBeenCalledWith(true);
    expect(e.setVisible).toHaveBeenCalledWith(true);
    expect(e.setLayout).toHaveBeenCalledWith(PHONE.layout, expect.any(Number));
    expect(e.load).toHaveBeenCalledTimes(1);
    expect(stage().dataset.state).toBe("loading");
    expect(stage().dataset.ready).toBe("false");
    act(() => opts.onReady());
    expect(stage().dataset.state).toBe("live");
    expect(stage().dataset.ready).toBe("true");
  });
  it("切走：同一拍 dispose，挂过的每个 document 监听都被同一函数摘掉；切回来重建新引擎", () => {
    const added = [], removed = [];
    const origAdd = document.addEventListener.bind(document), origRemove = document.removeEventListener.bind(document);
    vi.spyOn(document, "addEventListener").mockImplementation((t, f, o) => { added.push([t, f]); return origAdd(t, f, o); });
    vi.spyOn(document, "removeEventListener").mockImplementation((t, f, o) => { removed.push([t, f]); return origRemove(t, f, o); });
    const create = factory();
    mount({ createEngine: create });
    expect(added.map(([t]) => t).sort()).toEqual(["pointerdown", "pointermove", "pointerout", "visibilitychange"]);
    act(() => engines[0].opts.onReady());
    mount({ createEngine: create, active: false });
    expect(engines[0].e.dispose).toHaveBeenCalledTimes(1);
    expect(removed).toHaveLength(added.length);
    for (const [t, f] of added) expect(removed.some(([rt, rf]) => rt === t && rf === f)).toBe(true);
    expect(stage().dataset.ready).toBe("false");
    // 切走后的点按、可见性变化都不再到达旧引擎
    pointer("pointerdown", host.querySelector(".bg-hit"), 200, 300);
    expect(engines[0].e.pointer).not.toHaveBeenCalled();
    mount({ createEngine: create, active: true });
    expect(create).toHaveBeenCalledTimes(2);
    expect(engines[1].e).not.toBe(engines[0].e);
  });
  it("卸载：释放引擎", () => {
    const create = factory();
    mount({ createEngine: create });
    act(() => root.unmount());
    root = createRoot(host);
    expect(engines[0].e.dispose).toHaveBeenCalledTimes(1);
  });
  it("布局变化只改 setLayout、手机档变化不重建引擎", () => {
    const create = factory();
    mount({ createEngine: create });
    const L2 = yuweiLayoutForViewport(844, 390).layout;
    mount({ createEngine: create, layout: L2, mobile: true });
    expect(create).toHaveBeenCalledTimes(1);
    expect(engines[0].e.setLayout).toHaveBeenLastCalledWith(L2, expect.any(Number));
  });
});

describe("互动", () => {
  it("背景上的点按换算成画布坐标交给引擎；按钮上的点按放行；鼠标移动驱动视线，触屏移动不算", () => {
    const create = factory();
    mount({ createEngine: create });
    const { e } = engines[0];
    pointer("pointerdown", host.querySelector(".bg-hit"), 195, 300, "touch");
    expect(e.pointer).toHaveBeenCalledTimes(1);
    const [kind, x, y, type] = e.pointer.mock.calls[0];
    expect([kind, type]).toEqual(["down", "touch"]);
    const L = PHONE.layout;
    expect(x).toBeCloseTo((195 - L.ox) / L.s, 6); expect(y).toBeCloseTo((300 - L.oy) / L.s, 6);
    pointer("pointerdown", host.querySelector(".menu-btn"), 195, 300);
    expect(e.pointer).toHaveBeenCalledTimes(1);
    pointer("pointermove", host.querySelector(".bg-hit"), 100, 100, "touch");
    expect(e.pointer).toHaveBeenCalledTimes(1);
    pointer("pointermove", host.querySelector(".bg-hit"), 100, 100, "mouse");
    expect(e.pointer).toHaveBeenLastCalledWith("move", expect.any(Number), expect.any(Number), "mouse");
    pointer("pointerdown", host.querySelector(".bg-hit"), 1000, 2000); // 舞台矩形外
    expect(e.pointer).toHaveBeenCalledTimes(2);
  });
  it("指针离开窗口（pointerout 且 relatedTarget 为空）：引擎 leave，视线缓回", () => {
    mount({ createEngine: factory() });
    act(() => document.dispatchEvent(new MouseEvent("pointerout", { bubbles: true, relatedTarget: null })));
    expect(engines[0].e.leave).toHaveBeenCalledTimes(1);
    act(() => document.dispatchEvent(new MouseEvent("pointerout", { bubbles: true, relatedTarget: host })));
    expect(engines[0].e.leave).toHaveBeenCalledTimes(1);
  });
  it("页面隐藏 / 恢复：转告引擎（引擎据此停播 rAF）", () => {
    mount({ createEngine: factory() });
    const { e } = engines[0];
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    act(() => document.dispatchEvent(new Event("visibilitychange")));
    expect(e.setVisible).toHaveBeenLastCalledWith(false);
    Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
    act(() => document.dispatchEvent(new Event("visibilitychange")));
    expect(e.setVisible).toHaveBeenLastCalledWith(true);
  });
  it("isYuweiBackgroundTarget：只认首页根节点里、不在交互控件上的目标", () => {
    mount({ createEngine: factory(), active: false });
    expect(isYuweiBackgroundTarget(host.querySelector(".bg-hit"))).toBe(true);
    expect(isYuweiBackgroundTarget(host.querySelector(".menu-btn"))).toBe(false);
    expect(isYuweiBackgroundTarget(document.body)).toBe(false);
    expect(isYuweiBackgroundTarget(null)).toBe(false);
  });
});
