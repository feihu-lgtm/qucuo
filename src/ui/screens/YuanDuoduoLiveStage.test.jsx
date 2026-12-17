// @vitest-environment jsdom
// 首页元朵朵花池 WebGL 动态层：降级、停播、互动与清理。引擎用假对象注入，只验组件的生命周期契约；
// 真实 WebGL 渲染在无头 Chromium 里另行实测（见 PR 说明）。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import YuanDuoduoLiveStage, { isStageBackgroundTarget } from "./YuanDuoduoLiveStage.jsx";
import { createLoop } from "./yuanStageEngine.js";
import { layoutForViewport, canvasToContainer } from "./yuanStageLayout.js";
import { ANCHORS } from "./yuanduoduoRigCore.js";
import StartScreen from "./StartScreen.jsx";
// 浴池首图 / 开场动画暂时下线：下列标了 skipIf 的用例测的是开启时的行为，开关打开才跑（关时的行为见 startOffline.test.jsx）
import { BATH_CG_ENABLED } from "../entry/startBgMode.js";

vi.mock("../../copy/loadCopy.js", () => ({ loadCopy: () => "（文案桩）" }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const PHONE = layoutForViewport(390, 844);
let host, root, restoreMatchMedia;

const fakeEngine = () => ({ setLayout: vi.fn(), setActive: vi.fn(), setVisible: vi.fn(), pointer: vi.fn(), dispose: vi.fn(), load: vi.fn() });
const stage = () => host.querySelector(".start-live-stage");
const flush = async () => { for (let i = 0; i < 5; i += 1) await act(async () => { await new Promise((r) => setTimeout(r, 0)); }); };
const setReducedMotion = (on) => {
  const listeners = new Set();
  const mq = { matches: on, addEventListener: (_, f) => listeners.add(f), removeEventListener: (_, f) => listeners.delete(f) };
  const prev = window.matchMedia;
  window.matchMedia = vi.fn(() => mq);
  restoreMatchMedia = () => { window.matchMedia = prev; };
  return { flip(v) { mq.matches = v; listeners.forEach((f) => f()); } };
};
function mountStage(props) {
  // 舞台的点按监听只认 .start-screen-root 里的背景，这里按首页结构包一层
  act(() => root.render(
    <div className="start-screen-root">
      <div className="bg-hit" />
      <button type="button" className="menu-btn">开始游戏</button>
      <YuanDuoduoLiveStage layout={PHONE.layout} {...props} />
    </div>,
  ));
}
const pointerdown = (target, x, y, pointerType = "touch") => {
  const e = new MouseEvent("pointerdown", { bubbles: true, clientX: x, clientY: y });
  Object.defineProperty(e, "pointerType", { value: pointerType });
  act(() => target.dispatchEvent(e));
};

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function rect() {
    return this.classList && this.classList.contains("start-live-stage")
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
  it("jsdom 没有 WebGL：默认引擎直接回退静态图，不建画布", () => {
    expect(typeof window.WebGLRenderingContext).toBe("undefined");
    mountStage({});
    expect(stage().dataset.state).toBe("fallback");
    expect(stage().dataset.ready).toBe("false");
    expect(stage().querySelector("canvas")).toBeNull();
    expect(stage().getAttribute("aria-hidden")).toBe("true");
  });

  it.skipIf(!BATH_CG_ENABLED)("首页集成：有 WebGL 时动态层挂在两版首图之上，上下文拿不到就回退，不影响 classic 静态首图", async () => {
    window.localStorage.clear();
    window.WebGLRenderingContext = function WebGLRenderingContext() {};
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    try {
      act(() => root.render(<StartScreen onStart={() => {}} onLoadSlot={() => {}} onOpenSettings={() => {}} onExit={() => {}} />));
      await flush();
      const live = host.querySelector(".start-live-stage");
      expect(live).toBeTruthy();
      expect(live.dataset.state).toBe("fallback");
      expect(live.dataset.active).toBe("true");
      expect(host.querySelector('.start-screen-backdrop[data-on="true"]').dataset.bg).toBe("classic");
      // 构图变量写在根节点上，两版静态首图与动态层共用
      expect(host.querySelector(".start-screen-root").style.getPropertyValue("--start-bg-size")).toMatch(/px/);
      // 点「切换」到 sensual、再到 yuwei：花池动态层留着但标记停用（停播不卸载）；第三下循环回 classic 重新激活
      const yuan = () => [...host.querySelectorAll(".start-live-stage")].find((el) => !el.dataset.stage);
      act(() => host.querySelector("button.start-bg-toggle").click());
      expect(yuan().dataset.active).toBe("false");
      act(() => host.querySelector("button.start-bg-toggle").click());
      expect(yuan().dataset.active).toBe("false");
      act(() => host.querySelector("button.start-bg-toggle").click());
      expect(yuan().dataset.active).toBe("true");
    } finally {
      delete window.WebGLRenderingContext;
    }
  });

  it.skipIf(!BATH_CG_ENABLED)("首页在 jsdom（无 WebGL）下根本不挂动态层", async () => {
    window.localStorage.clear();
    act(() => root.render(<StartScreen onStart={() => {}} onLoadSlot={() => {}} onOpenSettings={() => {}} onExit={() => {}} />));
    await flush();
    expect(host.querySelector(".start-live-stage")).toBeNull();
    expect(host.querySelector('.start-screen-backdrop[data-on="true"]').dataset.bg).toBe("classic");
  });

  it("prefers-reduced-motion：不建引擎；中途关掉减少动效再恢复动态层", () => {
    const mq = setReducedMotion(true);
    const create = vi.fn(fakeEngine);
    mountStage({ createEngine: create });
    expect(stage().dataset.state).toBe("reduced");
    expect(create).not.toHaveBeenCalled();
    act(() => mq.flip(false));
    expect(create).toHaveBeenCalledTimes(1);
    expect(stage().dataset.state).toBe("loading");
    const engine = create.mock.results[0].value;
    act(() => mq.flip(true));
    expect(engine.dispose).toHaveBeenCalledTimes(1);
    expect(stage().dataset.state).toBe("reduced");
  });

  it("上下文创建失败（引擎返回 null）与加载出错（onFail）都回退静态图", async () => {
    mountStage({ createEngine: () => null });
    await flush();
    expect(stage().dataset.state).toBe("fallback");
    act(() => root.render(<div />));
    let opts;
    const engine = fakeEngine();
    mountStage({ createEngine: (o) => { opts = o; return engine; } });
    act(() => opts.onFail(new Error("decode")));
    expect(stage().dataset.state).toBe("fallback");
    expect(engine.dispose).toHaveBeenCalledTimes(1);
  });
});

describe("生命周期", () => {
  it("建引擎即交出容器、布局与移动档；首帧就绪才标 ready 淡入", () => {
    let opts;
    const engine = fakeEngine();
    mountStage({ mobile: true, createEngine: (o) => { opts = o; return engine; } });
    expect(opts.host).toBe(stage());
    expect(opts.mobile).toBe(true);
    expect(opts.base).toBe(import.meta.env.BASE_URL);
    expect(engine.load).toHaveBeenCalledTimes(1);
    expect(engine.setActive).toHaveBeenLastCalledWith(true);
    expect(engine.setLayout).toHaveBeenCalledWith(PHONE.layout, expect.any(Number));
    expect(engine.setLayout.mock.calls[0][1]).toBeLessThanOrEqual(2);
    expect(stage().dataset.ready).toBe("false");
    act(() => opts.onReady());
    expect(stage().dataset).toMatchObject({ state: "live", ready: "true", active: "true" });
  });

  it("切到色版停播、切回立即恢复；页面不可见暂停", () => {
    const engine = fakeEngine();
    const create = () => engine;
    mountStage({ createEngine: create });
    mountStage({ createEngine: create, active: false });
    expect(engine.setActive).toHaveBeenLastCalledWith(false);
    expect(stage().dataset.active).toBe("false");
    mountStage({ createEngine: create, active: true });
    expect(engine.setActive).toHaveBeenLastCalledWith(true);
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    act(() => document.dispatchEvent(new Event("visibilitychange")));
    expect(engine.setVisible).toHaveBeenLastCalledWith(false);
    Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
    act(() => document.dispatchEvent(new Event("visibilitychange")));
    expect(engine.setVisible).toHaveBeenLastCalledWith(true);
  });

  it("布局变化（转屏）只更新布局，不重建引擎", () => {
    const create = vi.fn(fakeEngine);
    mountStage({ createEngine: create });
    const engine = create.mock.results[0].value;
    const land = layoutForViewport(844, 390).layout;
    mountStage({ createEngine: create, layout: land, mobile: true });
    expect(create).toHaveBeenCalledTimes(1);
    expect(engine.setLayout).toHaveBeenLastCalledWith(land, expect.any(Number));
  });

  it("切到别的画面（active=false）：引擎留着只停播，document 监听当拍摘净；切回再挂上并补报可见性", () => {
    const added = [], removed = [];
    const origAdd = document.addEventListener.bind(document), origRemove = document.removeEventListener.bind(document);
    vi.spyOn(document, "addEventListener").mockImplementation((t, f, o) => { added.push([t, f]); return origAdd(t, f, o); });
    vi.spyOn(document, "removeEventListener").mockImplementation((t, f, o) => { removed.push([t, f]); return origRemove(t, f, o); });
    const engine = fakeEngine();
    const create = () => engine;
    mountStage({ createEngine: create });
    const mine = added.filter(([t]) => ["pointerdown", "pointermove", "visibilitychange"].includes(t));
    expect(mine).toHaveLength(3);
    mountStage({ createEngine: create, active: false });
    expect(engine.dispose).not.toHaveBeenCalled();
    expect(engine.setActive).toHaveBeenLastCalledWith(false);
    for (const [t, f] of mine) expect(removed.some(([rt, rf]) => rt === t && rf === f)).toBe(true);
    pointerdown(host.querySelector(".bg-hit"), 195, 250);
    expect(engine.pointer).not.toHaveBeenCalled();
    const visibleCalls = engine.setVisible.mock.calls.length;
    mountStage({ createEngine: create, active: true });
    expect(engine.setVisible.mock.calls.length).toBe(visibleCalls + 1);
    pointerdown(host.querySelector(".bg-hit"), 195, 250);
    expect(engine.pointer).toHaveBeenCalledTimes(1);
  });

  it("卸载：释放引擎、摘掉监听，之后的点按不再进引擎", () => {
    const engine = fakeEngine();
    const create = () => engine;
    mountStage({ createEngine: create });
    act(() => root.render(<div className="start-screen-root"><div className="bg-hit" /></div>));
    expect(engine.dispose).toHaveBeenCalledTimes(1);
    pointerdown(host.querySelector(".bg-hit"), 195, 250);
    act(() => document.dispatchEvent(new Event("visibilitychange")));
    expect(engine.pointer).not.toHaveBeenCalled();
    expect(engine.setVisible).toHaveBeenCalledTimes(1); // 只有挂载时那一次
  });
});

describe("互动", () => {
  it("手机上点背景：屏幕坐标准确反算回 1248×832 画布（点脸就是脸）", () => {
    const engine = fakeEngine();
    const create = () => engine;
    mountStage({ createEngine: create });
    const [sx, sy] = canvasToContainer(PHONE.layout, ANCHORS.faceROI.c[0], ANCHORS.faceROI.c[1]);
    pointerdown(host.querySelector(".bg-hit"), sx, sy, "touch");
    expect(engine.pointer).toHaveBeenCalledTimes(1);
    const [kind, x, y, type] = engine.pointer.mock.calls[0];
    expect([kind, type]).toEqual(["down", "touch"]);
    expect(x).toBeCloseTo(ANCHORS.faceROI.c[0], 3);
    expect(y).toBeCloseTo(ANCHORS.faceROI.c[1], 3);
  });

  it("按钮、链接、开关、菜单上的点按一律放行；色版下与舞台外的点按也不接", () => {
    const engine = fakeEngine();
    const create = () => engine;
    mountStage({ createEngine: create });
    pointerdown(host.querySelector(".menu-btn"), 100, 100);
    pointerdown(host.querySelector(".bg-hit"), 500, 100); // 舞台矩形外
    expect(engine.pointer).not.toHaveBeenCalled();
    mountStage({ createEngine: create, active: false });
    pointerdown(host.querySelector(".bg-hit"), 100, 100);
    expect(engine.pointer).not.toHaveBeenCalled();
  });

  it("isStageBackgroundTarget：只认首页根节点内的非交互元素", () => {
    const wrap = document.createElement("div");
    wrap.innerHTML = `<div class="start-screen-root"><p class="blank"><span class="deep"></span></p><nav class="start-screen-menu"><span class="lbl"></span></nav>
      <div class="start-bg-toggle"><i class="t"></i></div><a href="#"><b class="in-link"></b></a></div><div class="outside"></div>`;
    document.body.appendChild(wrap);
    const q = (s) => wrap.querySelector(s);
    expect(isStageBackgroundTarget(q(".deep"))).toBe(true);
    expect(isStageBackgroundTarget(q(".start-screen-root"))).toBe(true);
    for (const s of [".lbl", ".t", ".in-link", ".outside"]) expect(isStageBackgroundTarget(q(s)), s).toBe(false);
    expect(isStageBackgroundTarget(null)).toBe(false);
    wrap.remove();
  });
});

describe("渲染循环 createLoop", () => {
  it("start/stop 幂等；stop 立刻取消已排的帧；dispose 后不再调度", () => {
    let next = 1;
    const queue = new Map();
    const raf = vi.fn((cb) => { const id = next++; queue.set(id, cb); return id; });
    const caf = vi.fn((id) => queue.delete(id));
    const run = (ts) => { const [[id, cb]] = [...queue]; queue.delete(id); cb(ts); };
    const tick = vi.fn();
    const loop = createLoop(tick, { raf, caf });
    loop.start(); loop.start();
    expect(raf).toHaveBeenCalledTimes(1);
    run(1000); run(1016);
    expect(tick).toHaveBeenCalledTimes(2);
    expect(tick.mock.calls[1][0]).toBeCloseTo(0.016, 5);
    loop.stop();
    expect(caf).toHaveBeenCalledTimes(1);
    expect(queue.size).toBe(0);
    expect(loop.isRunning()).toBe(false);
    loop.start();
    run(5000); // 停播很久后恢复：dt 不会把 4 秒一次性灌进物理
    expect(tick.mock.calls[2][0]).toBeCloseTo(1 / 60, 5);
    loop.dispose();
    loop.start();
    expect(queue.size).toBe(0);
  });
});
