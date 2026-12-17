// @vitest-environment jsdom
// 回归（Devin Review）：首页元朵朵花池动态层是可选 chunk。它加载失败时只撤掉这一层：
// 不触发 preloadErrorFallback 整页刷新、不冒泡到全局 ErrorBoundary，主菜单照常可用；
// 不需要动态层（初始即 sensual、开了减少动效、没有 WebGL）时根本不去拉这个 chunk。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import StartScreen from "./StartScreen.jsx";
import ErrorBoundary from "../components/ErrorBoundary.jsx";
import OptionalLayerBoundary from "./OptionalLayerBoundary.jsx";
import { installPreloadErrorFallback } from "../../app/preloadErrorFallback.js";
import { START_BG_MODE_KEY } from "../entry/startBgMode.js";
import { saveToSlot } from "../../infra/saves.js";
// 浴池首图 / 开场动画暂时下线：下列标了 skipIf 的用例测的是开启时的行为，开关打开才跑（关时的行为见 startOffline.test.jsx）
import { BATH_CG_ENABLED } from "../entry/startBgMode.js";

const chunk = vi.hoisted(() => ({ loads: 0 }));
// 模拟 vite 的 __vitePreload：分块拉不到时先派发 vite:preloadError（payload 点名分块 URL），未被拦就原样抛出
vi.mock("./YuanDuoduoLiveStage.jsx", () => {
  chunk.loads += 1;
  const err = new TypeError("Failed to fetch dynamically imported module: https://x.github.io/qucuo/assets/YuanDuoduoLiveStage-Qg1-4Lt6.js");
  const e = new Event("vite:preloadError", { cancelable: true });
  e.payload = err;
  window.dispatchEvent(e);
  if (!e.defaultPrevented) throw err;
  return {};
});
vi.mock("../../copy/loadCopy.js", () => ({ loadCopy: () => "（文案桩）" }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host, root, handler, reload, prevMatchMedia;
const flush = async () => { for (let i = 0; i < 8; i += 1) await act(async () => { await new Promise((r) => setTimeout(r, 0)); }); };
// 懒加载与 Suspense 的落定时机受并行负载影响：按条件轮询（最多约 3 秒），不靠固定拍数
const waitUntil = async (cond) => { for (let i = 0; i < 150 && !cond(); i += 1) await act(async () => { await new Promise((r) => setTimeout(r, 20)); }); return cond(); };
const btn = (text) => [...host.querySelectorAll("button")].find((b) => b.textContent.includes(text));
const props = () => ({ onStart: vi.fn(), onLoadSlot: vi.fn(), onOpenSettings: vi.fn(), onOpenCardImport: vi.fn(), onQuickBattle: vi.fn(), onTavernSim: vi.fn(), onExit: vi.fn() });
const mount = (p) => act(() => root.render(<ErrorBoundary label="程序" onReset={() => {}}><StartScreen {...p} /></ErrorBoundary>));
const setReduced = (on) => { window.matchMedia = vi.fn(() => ({ matches: on, addEventListener: () => {}, removeEventListener: () => {} })); };

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem("qucuo.entryLang", "zh");
  window.WebGLRenderingContext = function WebGLRenderingContext() {}; // 让首页认为浏览器有 WebGL
  prevMatchMedia = window.matchMedia;
  reload = vi.fn();
  handler = installPreloadErrorFallback({ storage: window.sessionStorage, reload, saveSnapshot: () => {} });
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  vi.spyOn(window.HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  window.removeEventListener("vite:preloadError", handler);
  delete window.WebGLRenderingContext;
  window.matchMedia = prevMatchMedia;
  window.sessionStorage.clear();
  vi.restoreAllMocks();
});

describe("不需要动态层时不拉可选 chunk", () => {
  it.skipIf(!BATH_CG_ENABLED)("初始即 sensual：不加载", async () => {
    window.localStorage.setItem(START_BG_MODE_KEY, "sensual");
    mount(props());
    await flush();
    expect(chunk.loads).toBe(0);
    expect(host.querySelector(".start-live-stage")).toBeNull();
  });

  it("开了减少动态效果：不加载", async () => {
    setReduced(true);
    mount(props());
    await flush();
    expect(chunk.loads).toBe(0);
  });

  it("没有 WebGL：不加载", async () => {
    delete window.WebGLRenderingContext;
    mount(props());
    await flush();
    expect(chunk.loads).toBe(0);
  });
});

describe("可选 chunk 加载失败", () => {
  it.skipIf(!BATH_CG_ENABLED)("不整页刷新、不进全局崩溃页，静态首图在，主菜单与「切换」按钮全部可用", async () => {
    const p = props();
    mount(p);
    await waitUntil(() => chunk.loads === 1);
    await flush();
    expect(chunk.loads).toBe(1); // 确实去拉了，而且失败了
    expect(reload).not.toHaveBeenCalled();
    expect(document.getElementById("qucuo-preload-notice")).toBeNull();
    expect(host.querySelector(".start-live-stage")).toBeNull();
    expect(host.querySelector('.start-screen-backdrop[data-on="true"]').dataset.bg).toBe("classic");
    expect(host.textContent).not.toMatch(/崩溃|出错了|重试/);
    for (const label of ["开始游戏", "图鉴", "设置", "退出"]) expect(btn(label), label).toBeTruthy();
    act(() => btn("设置").click());
    expect(p.onOpenSettings).toHaveBeenCalledTimes(1);
    act(() => btn("退出").click());
    expect(p.onExit).toHaveBeenCalledTimes(1);
    act(() => host.querySelector("button.start-bg-toggle").click());
    expect(host.querySelector('.start-screen-backdrop[data-on="true"]').dataset.bg).toBe("sensual");
    act(() => host.querySelector("button.start-bg-toggle").click());
    expect(host.querySelector('.start-screen-backdrop[data-on="true"]').dataset.bg).toBe("yuwei");
    act(() => host.querySelector("button.start-bg-toggle").click());
    expect(host.querySelector('.start-screen-backdrop[data-on="true"]').dataset.bg).toBe("classic");
    await flush();
    expect(reload).not.toHaveBeenCalled();
    act(() => btn("开始游戏").click());
    expect(await waitUntil(() => !!document.querySelector(".start-intro"))).toBe(true); // 开场原片照放
  });

  it("有存档时「加载游戏」→ 选档 → 读档，全程不受动态层失败影响", async () => {
    const id = saveToSlot({ savedAt: Date.now(), preset: { name: "测试侠" } }, "测试档");
    const p = props();
    mount(p);
    await flush();
    const load = btn("加载游戏");
    expect(load.disabled).toBe(false);
    act(() => load.click());
    const slot = [...host.querySelectorAll(".start-screen-panel-item")].find((b) => b.textContent.includes("测试档"));
    expect(slot).toBeTruthy();
    act(() => slot.click());
    expect(p.onLoadSlot).toHaveBeenCalledWith(id);
    expect(reload).not.toHaveBeenCalled();
  });
});

describe("局部错误边界", () => {
  it("可选层渲染期抛错只撤掉这一层，兄弟节点与外层全局边界不受影响", () => {
    const Boom = () => { throw new Error("driver lost"); };
    act(() => root.render(
      <ErrorBoundary label="程序" onReset={() => {}}>
        <OptionalLayerBoundary><Boom /></OptionalLayerBoundary>
        <button type="button">开始游戏</button>
      </ErrorBoundary>,
    ));
    expect(btn("开始游戏")).toBeTruthy();
    expect(host.textContent).toBe("开始游戏");
  });
});
