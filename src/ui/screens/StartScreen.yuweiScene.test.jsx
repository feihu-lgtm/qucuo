// @vitest-environment jsdom
// 首页三态画面与余味酒楼夜窗接入：默认页不变、三态循环与持久化（兼容旧值）、余味资源懒加载、
// 同一时刻最多一个动态舞台活跃、余味分块失败时只撤这一层。两个舞台分块都换成记录 props 的桩。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ErrorBoundary from "../components/ErrorBoundary.jsx";
import { START_BG_MODE_KEY } from "../entry/startBgMode.js";
// 浴池首图 / 开场动画暂时下线：下列标了 skipIf 的用例测的是开启时的行为，开关打开才跑（关时的行为见 startOffline.test.jsx）
import { BATH_CG_ENABLED } from "../entry/startBgMode.js";

const chunk = vi.hoisted(() => ({ yuan: 0, yuwei: 0, yuweiFail: false, props: { yuan: [], yuwei: [] } }));
vi.mock("../../copy/loadCopy.js", () => ({ loadCopy: () => "（文案桩）" }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const BASE = import.meta.env.BASE_URL;

// StartScreen 把两个可选分块的 lazy() 存在模块级：每个用例重置模块表再导入，分块计数与失败注入才按用例独立
let StartScreen, host, root, prevMatchMedia;
const waitUntil = async (cond) => { for (let i = 0; i < 150 && !cond(); i += 1) await act(async () => { await new Promise((r) => setTimeout(r, 10)); }); return cond(); };
const flush = async () => { for (let i = 0; i < 6; i += 1) await act(async () => { await new Promise((r) => setTimeout(r, 0)); }); };
const mount = () => act(() => root.render(
  <ErrorBoundary label="程序" onReset={() => {}}>
    <StartScreen onStart={vi.fn()} onLoadSlot={vi.fn()} onOpenSettings={vi.fn()} onOpenCardImport={vi.fn()} onQuickBattle={vi.fn()} onTavernSim={vi.fn()} onExit={vi.fn()} />
  </ErrorBoundary>,
));
const toggle = () => host.querySelector("button.start-bg-toggle");
const click = () => act(() => toggle().click());
const shown = () => host.querySelector('.start-screen-backdrop[data-on="true"]').dataset.bg;
const stub = (k) => host.querySelector(`[data-stub="${k}"]`);
const activeStages = () => [...host.querySelectorAll(".stub-stage")].filter((e) => e.dataset.active === "true").map((e) => e.dataset.stub);
const yuweiBg = () => host.querySelector('.start-screen-backdrop[data-bg="yuwei"]');

const stubModule = async (key) => {
  chunk[key] += 1;
  if (key === "yuwei" && chunk.yuweiFail) throw new TypeError("Failed to fetch dynamically imported module: https://x.github.io/qucuo/assets/YuweiTavernLiveStage-abc.js");
  const R = await import("react");
  return { default: (p) => { chunk.props[key].push(p); return R.createElement("div", { className: "stub-stage", "data-stub": key, "data-active": String(!!p.active) }); } };
};

beforeEach(async () => {
  vi.resetModules();
  vi.doMock("./YuanDuoduoLiveStage.jsx", () => stubModule("yuan"));
  vi.doMock("./YuweiTavernLiveStage.jsx", () => stubModule("yuwei"));
  chunk.yuan = 0; chunk.yuwei = 0; chunk.yuweiFail = false; chunk.props = { yuan: [], yuwei: [] };
  window.localStorage.clear();
  window.localStorage.setItem("qucuo.entryLang", "zh");
  window.WebGLRenderingContext = function WebGLRenderingContext() {};
  prevMatchMedia = window.matchMedia;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  vi.spyOn(window.HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());
  vi.spyOn(console, "error").mockImplementation(() => {});
  StartScreen = (await import("./StartScreen.jsx")).default;
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  delete window.WebGLRenderingContext;
  window.matchMedia = prevMatchMedia;
  vi.restoreAllMocks();
});

describe("默认页不变", () => {
  it.skipIf(!BATH_CG_ENABLED)("首次进入：classic 元朵朵花池清雅版 + 花池动态层；余味分块不拉、余味底图不挂图源", async () => {
    mount();
    await waitUntil(() => !!stub("yuan"));
    expect(shown()).toBe("classic");
    expect(toggle().dataset.mode).toBe("classic");
    expect(host.querySelector(".start-screen-root").dataset.scene).toBe("classic");
    expect(stub("yuan").dataset.active).toBe("true");
    expect(chunk.yuwei).toBe(0);
    expect(stub("yuwei")).toBeNull();
    expect(yuweiBg().style.backgroundImage).toBe("");
    expect(yuweiBg().dataset.on).toBe("false");
    expect(host.querySelectorAll("button.start-bg-toggle")).toHaveLength(1);
  });
});

describe("三态循环 + 同一时刻最多一个舞台活跃", () => {
  it.skipIf(!BATH_CG_ENABLED)("classic → sensual → yuwei → classic → …：每一步至多一个舞台 active，余味首次切到才拉分块、挂底图", async () => {
    mount();
    await waitUntil(() => !!stub("yuan"));
    expect(activeStages()).toEqual(["yuan"]);

    click();
    expect(shown()).toBe("sensual");
    expect(activeStages()).toEqual([]);
    expect(window.localStorage.getItem(START_BG_MODE_KEY)).toBe("sensual");
    expect(chunk.yuwei).toBe(0);

    click();
    expect(shown()).toBe("yuwei");
    expect(host.querySelector(".start-screen-root").dataset.scene).toBe("yuwei");
    expect(yuweiBg().style.backgroundImage).toContain(`${BASE}start-rig-yuwei/yuwei-fallback.png`);
    expect(window.localStorage.getItem(START_BG_MODE_KEY)).toBe("yuwei");
    await waitUntil(() => !!stub("yuwei"));
    expect(chunk.yuwei).toBe(1);
    expect(activeStages()).toEqual(["yuwei"]);
    expect(stub("yuan").dataset.active).toBe("false"); // 花池留着但停用

    click();
    expect(shown()).toBe("classic");
    expect(activeStages()).toEqual(["yuan"]);
    expect(stub("yuwei").dataset.active).toBe("false");
    // 再转一整圈：分块不重复拉，余味底图图源常驻（交叉淡入淡出不白闪）
    for (let i = 0; i < 3; i += 1) { click(); expect(activeStages().length).toBeLessThanOrEqual(1); }
    expect(shown()).toBe("classic");
    expect(chunk.yuan).toBe(1); expect(chunk.yuwei).toBe(1);
    expect(yuweiBg().style.backgroundImage).toContain("yuwei-fallback.png");
    expect(host.querySelectorAll(".start-screen-backdrop")).toHaveLength(3);
  });
  it("余味舞台拿到自己的构图（与花池不同的焦点）与手机档；根节点同时写两组构图变量", async () => {
    window.localStorage.setItem(START_BG_MODE_KEY, "yuwei");
    mount();
    await waitUntil(() => !!stub("yuwei"));
    const p = chunk.props.yuwei[chunk.props.yuwei.length - 1];
    expect(p.active).toBe(true);
    expect(p.layout).toMatchObject({ cw: expect.any(Number), ch: expect.any(Number), s: expect.any(Number) });
    expect(typeof p.mobile).toBe("boolean");
    const style = host.querySelector(".start-screen-root").style;
    expect(style.getPropertyValue("--yuwei-bg-size")).toMatch(/px/);
    expect(style.getPropertyValue("--start-bg-size")).toMatch(/px/);
  });
});

describe("持久化与旧档兼容", () => {
  it.skipIf(!BATH_CG_ENABLED)("记住 yuwei：直接进余味，只拉余味分块不拉花池分块", async () => {
    window.localStorage.setItem(START_BG_MODE_KEY, "yuwei");
    mount();
    await waitUntil(() => !!stub("yuwei"));
    expect(shown()).toBe("yuwei");
    expect(chunk.yuan).toBe(0);
    expect(activeStages()).toEqual(["yuwei"]);
    click();
    expect(shown()).toBe("classic");
    await waitUntil(() => !!stub("yuan"));
    expect(activeStages()).toEqual(["yuan"]);
  });
  it.skipIf(!BATH_CG_ENABLED)("旧版存的 classic / sensual 原样读回；写坏的值与空值退回默认 classic，下一下切到 sensual", async () => {
    for (const [stored, expected] of [["classic", "classic"], ["sensual", "sensual"], ["allure", "classic"], ["", "classic"], ["{\"x\":1}", "classic"]]) {
      window.localStorage.setItem(START_BG_MODE_KEY, stored);
      act(() => root.unmount());
      root = createRoot(host);
      mount();
      await flush();
      expect(shown(), stored).toBe(expected);
    }
    click();
    expect(shown()).toBe("sensual");
    expect(window.localStorage.getItem(START_BG_MODE_KEY)).toBe("sensual");
  });
  it.skipIf(!BATH_CG_ENABLED)("localStorage 写入抛错：照样循环，只是不记住", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("quota"); });
    mount();
    click(); click();
    expect(shown()).toBe("yuwei");
    click();
    expect(shown()).toBe("classic");
  });
});

describe("降级", () => {
  it.skipIf(!BATH_CG_ENABLED)("减少动态效果：三态照样切换，但两个动态舞台都不挂、分块都不拉，余味露静态底图", async () => {
    window.matchMedia = vi.fn(() => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} }));
    mount();
    click(); click();
    await flush();
    expect(shown()).toBe("yuwei");
    expect(yuweiBg().style.backgroundImage).toContain("yuwei-fallback.png");
    expect(chunk.yuan + chunk.yuwei).toBe(0);
    expect(host.querySelector(".stub-stage")).toBeNull();
  });
  it("没有 WebGL：余味只有静态底图", async () => {
    delete window.WebGLRenderingContext;
    window.localStorage.setItem(START_BG_MODE_KEY, "yuwei");
    mount();
    await flush();
    expect(shown()).toBe("yuwei");
    expect(chunk.yuwei).toBe(0);
  });
  it.skipIf(!BATH_CG_ENABLED)("余味分块加载失败：只撤这一层，静态底图在，菜单与「切换」照常，不进全局崩溃页", async () => {
    chunk.yuweiFail = true;
    mount();
    click(); click();
    await waitUntil(() => chunk.yuwei === 1);
    await flush();
    expect(shown()).toBe("yuwei");
    expect(stub("yuwei")).toBeNull();
    expect(host.textContent).not.toMatch(/崩溃|出错了|重试/);
    expect([...host.querySelectorAll("button")].some((b) => b.textContent.includes("开始游戏"))).toBe(true);
    click();
    expect(shown()).toBe("classic");
  });
});
