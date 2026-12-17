// @vitest-environment jsdom
// 回归：Safari 上动效分块自身失败时只报 "Importing a module script failed."（不带 URL）。
// preloadErrorFallback 无法识别来源，按核心分块 preventDefault + 刷新一次；vite 此时让 import() 返回 undefined。
// 首页加载点必须把这种情况也回退成空组件：主菜单不崩、不进全局错误页。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import StartScreen from "./StartScreen.jsx";
import ErrorBoundary from "../components/ErrorBoundary.jsx";
import { installPreloadErrorFallback } from "../../app/preloadErrorFallback.js";
// 浴池首图 / 开场动画暂时下线：下列标了 skipIf 的用例测的是开启时的行为，开关打开才跑（关时的行为见 startOffline.test.jsx）
import { BATH_CG_ENABLED } from "../entry/startBgMode.js";

vi.mock("./YuanDuoduoLiveStage.jsx", () => {
  const err = new TypeError("Importing a module script failed.");
  const e = new Event("vite:preloadError", { cancelable: true });
  e.payload = err;
  window.dispatchEvent(e);
  if (!e.defaultPrevented) throw err;
  return {}; // 被 preventDefault 后 vite 不再抛错，模块形同空对象
});
vi.mock("../../copy/loadCopy.js", () => ({ loadCopy: () => "（文案桩）" }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host, root, handler, reload;
const flush = async () => { for (let i = 0; i < 8; i += 1) await act(async () => { await new Promise((r) => setTimeout(r, 0)); }); };
// 懒加载与 Suspense 的落定时机受并行负载影响：按条件轮询（最多约 3 秒），不靠固定拍数
const waitUntil = async (cond) => { for (let i = 0; i < 150 && !cond(); i += 1) await act(async () => { await new Promise((r) => setTimeout(r, 20)); }); return cond(); };
beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem("qucuo.entryLang", "zh");
  window.WebGLRenderingContext = function WebGLRenderingContext() {};
  reload = vi.fn();
  handler = installPreloadErrorFallback({ storage: window.sessionStorage, reload, saveSnapshot: () => {} });
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  window.removeEventListener("vite:preloadError", handler);
  delete window.WebGLRenderingContext;
  window.sessionStorage.clear();
  vi.restoreAllMocks();
});

it.skipIf(!BATH_CG_ENABLED)("Safari 无 URL 失败：按核心刷新一次，首页回退静态首图，主菜单完好可点", async () => {
  const onOpenSettings = vi.fn();
  act(() => root.render(<ErrorBoundary label="程序" onReset={() => {}}><StartScreen onStart={() => {}} onLoadSlot={() => {}} onOpenSettings={onOpenSettings} onExit={() => {}} /></ErrorBoundary>));
  await waitUntil(() => reload.mock.calls.length > 0);
  await flush();
  expect(reload).toHaveBeenCalledTimes(1);
  expect(host.querySelector(".start-live-stage")).toBeNull();
  expect(host.querySelector('.start-screen-backdrop[data-on="true"]').dataset.bg).toBe("classic");
  const settings = [...host.querySelectorAll("button")].find((b) => b.textContent.includes("设置"));
  expect(settings).toBeTruthy();
  act(() => settings.click());
  expect(onOpenSettings).toHaveBeenCalledTimes(1);
  expect([...host.querySelectorAll(".start-screen-menu-item")].length).toBeGreaterThanOrEqual(4);
});
