// @vitest-environment jsdom
// 首页三态画面（默认 classic 元朵朵花池清雅版 → sensual → yuwei 余味夜窗）+ 右下单个「切换」按钮 + 点「开始游戏」全屏开场原片。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import StartScreen from "./StartScreen.jsx";
import CharacterCreate from "./CharacterCreate.jsx";
import StartIntro, { playWithMutedFallback } from "./StartIntro.jsx";
import {
  DEFAULT_START_BG_MODE, START_BG_MODE_KEY, START_BG_MODES, nextStartBgMode, readStartBgMode, startBgStyle, startBgUrl, writeStartBgMode,
} from "../entry/startBgMode.js";
import { ENTRY_COPY } from "../entry/copy.js";
import * as viewport from "../../utils/viewport.js";
// 浴池首图 / 开场动画暂时下线：下列标了 skipIf 的用例测的是开启时的行为，开关打开才跑（关时的行为见 startOffline.test.jsx）
import { BATH_CG_ENABLED, START_INTRO_ENABLED } from "../entry/startBgMode.js";

vi.mock("../../copy/loadCopy.js", () => ({ loadCopy: () => "（文案桩）" }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const BASE = import.meta.env.BASE_URL;

let host, root;
const mountStart = (onStart = vi.fn()) => {
  act(() => root.render(<StartScreen onStart={onStart} onLoadSlot={() => {}} onOpenSettings={() => {}} onOpenCardImport={() => {}} onQuickBattle={() => {}} onTavernSim={() => {}} onExit={() => {}} />));
  return onStart;
};
const shown = () => host.querySelector('.start-screen-backdrop[data-on="true"]');
const switchBtn = () => host.querySelector("button.start-bg-toggle");
const flush = async () => { for (let i = 0; i < 5; i += 1) await act(async () => { await Promise.resolve(); }); };
const waitFor = async (sel) => { for (let i = 0; i < 30 && !document.querySelector(sel); i += 1) await flush(); return document.querySelector(sel); };

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem("qucuo.entryLang", "zh");
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  vi.spyOn(window.HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());
});
afterEach(() => { act(() => root.unmount()); host.remove(); vi.restoreAllMocks(); });

describe("startBgMode 工具", () => {
  it.skipIf(!BATH_CG_ENABLED)("默认 classic → start-bg.png；sensual → start-bg-sensual.png；yuwei → 余味无损回退图；路径走 BASE", () => {
    expect(DEFAULT_START_BG_MODE).toBe("classic");
    expect(START_BG_MODES).toEqual(["classic", "sensual", "yuwei", "duoduoRain", "sutang", "sutangSensual", "meiduo", "maoerRoof"]);
    expect(startBgUrl("yuwei")).toBe(`${BASE}start-rig-yuwei/yuwei-fallback.png`);
    expect(startBgUrl("yuwei", "/qucuo/")).toBe("/qucuo/start-rig-yuwei/yuwei-fallback.png");
    expect(readStartBgMode()).toBe("classic");
    expect(startBgUrl("classic")).toBe(`${BASE}start-bg.png`);
    expect(startBgUrl("sensual")).toBe(`${BASE}start-bg-sensual.png`);
    expect(startBgUrl("bogus")).toBe(`${BASE}start-bg.png`);
    expect(startBgUrl("sensual", "/qucuo/")).toBe("/qucuo/start-bg-sensual.png");
    expect(startBgStyle("classic", "/qucuo/")).toEqual({ backgroundImage: "url('/qucuo/start-bg.png')" });
  });
  it.skipIf(!BATH_CG_ENABLED)("读写兜底：非法值退回默认；localStorage 抛错时读回默认、写返回 false 不炸", () => {
    window.localStorage.setItem(START_BG_MODE_KEY, "weird");
    expect(readStartBgMode()).toBe("classic");
    expect(writeStartBgMode("sensual")).toBe(true);
    expect(readStartBgMode()).toBe("sensual");
    expect(writeStartBgMode("weird")).toBe(false);
    expect(writeStartBgMode("yuwei")).toBe(true);
    expect(readStartBgMode()).toBe("yuwei");
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("private mode"); });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("quota"); });
    expect(readStartBgMode()).toBe("classic");
    expect(writeStartBgMode("sensual")).toBe(false);
  });
  it.skipIf(!BATH_CG_ENABLED)("循环顺序 classic → sensual → yuwei → classic；非法值视同默认", () => {
    expect(nextStartBgMode("classic")).toBe("sensual");
    expect(nextStartBgMode("sensual")).toBe("yuwei");
    expect(nextStartBgMode("yuwei")).toBe("classic");
    expect(nextStartBgMode("bogus")).toBe("sensual");
    expect(nextStartBgMode(null)).toBe("sensual");
  });
});

describe("首页「切换」按钮", () => {
  it.skipIf(!BATH_CG_ENABLED)("默认 classic；单个按钮，文案「切换」，中性 aria-label / title；点击按三态循环并写入 localStorage", () => {
    mountStart();
    const btn = switchBtn();
    expect(btn).toBeTruthy();
    expect(host.querySelectorAll("button.start-bg-toggle")).toHaveLength(1);
    expect(host.querySelector('.start-bg-toggle[role="group"]')).toBeNull();
    expect(btn.getAttribute("type")).toBe("button");
    expect(btn.textContent).toBe("切换");
    expect(btn.getAttribute("aria-label")).toBe("切换首页画面");
    expect(btn.getAttribute("title")).toBe("切换首页画面");
    // 循环按钮不是开关：不带 aria-pressed，当前画面只记在 data-mode
    expect(btn.hasAttribute("aria-pressed")).toBe(false);
    expect(btn.dataset.mode).toBe("classic");
    expect(shown().dataset.bg).toBe("classic");
    expect(shown().style.backgroundImage).toContain(`${BASE}start-bg.png`);

    act(() => btn.click());
    expect(shown().dataset.bg).toBe("sensual");
    expect(shown().style.backgroundImage).toContain(`${BASE}start-bg-sensual.png`);
    expect(window.localStorage.getItem(START_BG_MODE_KEY)).toBe("sensual");
    expect(switchBtn().dataset.mode).toBe("sensual");
    expect(switchBtn().textContent).toBe("切换");

    act(() => switchBtn().click());
    expect(shown().dataset.bg).toBe("yuwei");
    expect(shown().style.backgroundImage).toContain(`${BASE}start-rig-yuwei/yuwei-fallback.png`);
    expect(window.localStorage.getItem(START_BG_MODE_KEY)).toBe("yuwei");
    expect(switchBtn().textContent).toBe("切换");

    act(() => switchBtn().click());
    expect(shown().dataset.bg).toBe("classic");
    expect(window.localStorage.getItem(START_BG_MODE_KEY)).toBe("classic");
    expect(switchBtn().hasAttribute("aria-pressed")).toBe(false);
    // 三层叠放，切换只换 data-on（交叉淡入），不卸载图层
    expect(host.querySelectorAll(".start-screen-backdrop")).toHaveLength(3);
  });
  it.skipIf(!BATH_CG_ENABLED)("页面可见文案、aria-label、title 里没有旧的二选一字样（中英两种模式 × 三态画面）", () => {
    const banned = /色|Allure|Classic/;
    for (const lang of ["zh", "en"]) {
      window.localStorage.setItem("qucuo.entryLang", lang);
      window.localStorage.removeItem(START_BG_MODE_KEY);
      act(() => root.unmount());
      root = createRoot(host);
      mountStart();
      for (let i = 0; i < 3; i += 1) {
        expect(host.textContent, `${lang}#${i}`).not.toMatch(banned);
        for (const el of host.querySelectorAll("[aria-label], [title]")) {
          expect(`${el.getAttribute("aria-label") || ""}${el.getAttribute("title") || ""}`, `${lang}#${i}`).not.toMatch(banned);
        }
        expect(switchBtn().textContent).toBe(lang === "zh" ? "切换" : "Switch");
        act(() => switchBtn().click());
      }
    }
    expect(switchBtn().textContent).toBe("Switch");
    expect(switchBtn().getAttribute("aria-label")).toBe("Switch scene");
    expect(switchBtn().getAttribute("title")).toBe("Switch scene");
  });
  it.skipIf(!BATH_CG_ENABLED)("记住的 sensual：再进首页直接显示 sensual；localStorage 不可用时照样渲染默认 classic", () => {
    window.localStorage.setItem(START_BG_MODE_KEY, "sensual");
    mountStart();
    expect(shown().dataset.bg).toBe("sensual");
    expect(switchBtn().dataset.mode).toBe("sensual");
    act(() => root.unmount());
    root = createRoot(host);
    vi.spyOn(Storage.prototype, "getItem").mockImplementation((k) => { if (k === START_BG_MODE_KEY) throw new Error("x"); return null; });
    mountStart();
    expect(shown().dataset.bg).toBe("classic");
  });
  it.skipIf(!BATH_CG_ENABLED)("文案：中英键一致，旧键已清理，SSR 输出单个按钮", () => {
    const html = renderToStaticMarkup(<StartScreen onStart={() => {}} onLoadSlot={() => {}} onOpenSettings={() => {}} onExit={() => {}} />);
    expect(html).toMatch(/<button type="button" class="start-bg-toggle" data-mode="classic" aria-label="[^"]+" title="[^"]+">[^<]+<\/button>/);
    expect(html.match(/class="start-bg-toggle"/g)).toHaveLength(1);
    expect(html.match(/<button[^>]*class="start-bg-toggle"[^>]*>/)[0]).not.toContain("aria-pressed");
    expect(ENTRY_COPY.zh).toMatchObject({ bgSwitch: "切换", bgSwitchLabel: "切换首页画面", introSkip: "跳过" });
    expect(ENTRY_COPY.en).toMatchObject({ bgSwitch: "Switch", bgSwitchLabel: "Switch scene", introSkip: "Skip" });
    for (const lang of ["zh", "en"]) {
      for (const dead of ["bgModeAria", "bgModeTitle", "bgSensual", "bgClassic"]) expect(ENTRY_COPY[lang], `${lang}.${dead}`).not.toHaveProperty(dead);
    }
    expect(Object.keys(ENTRY_COPY.zh).sort()).toEqual(Object.keys(ENTRY_COPY.en).sort());
  });
});

describe("创角背景同步", () => {
  it.skipIf(!BATH_CG_ENABLED)("默认 start-bg.png；首页切到 sensual / yuwei 后创角跟着读对应底图、循环回来读 start-bg.png；保持深压暗", () => {
    const bgOf = () => {
      const html = renderToStaticMarkup(<CharacterCreate onConfirm={() => {}} />);
      return html.match(/class="entry-backdrop" data-dim="deep" style="([^"]+)"/)?.[1] || "";
    };
    expect(bgOf()).toContain(`${BASE}start-bg.png`);
    writeStartBgMode("sensual");
    expect(bgOf()).toContain(`${BASE}start-bg-sensual.png`);
    // 经首页按钮切换，创角同步
    window.localStorage.removeItem(START_BG_MODE_KEY);
    mountStart();
    act(() => switchBtn().click());
    expect(bgOf()).toContain(`${BASE}start-bg-sensual.png`);
    act(() => switchBtn().click());
    expect(bgOf()).toContain(`${BASE}start-rig-yuwei/yuwei-fallback.png`);
    act(() => switchBtn().click());
    expect(bgOf()).toContain(`${BASE}start-bg.png`);
  });
});

describe("开始游戏 → 全屏开场原片", () => {
  it.skipIf(!START_INTRO_ENABLED)("点「开始游戏」渲染动画层（原片 + classic 首图做海报、playsInline、preload）；播完调 onStart 且只一次", async () => {
    const onStart = mountStart();
    act(() => [...host.querySelectorAll("button")].find((b) => b.textContent.includes("开始游戏")).click());
    const video = await waitFor(".start-intro video");
    expect(video.getAttribute("src")).toBe(`${BASE}start-intro.mp4`);
    expect(video.getAttribute("poster")).toBe(`${BASE}start-bg.png`);
    expect(video.hasAttribute("playsinline")).toBe(true);
    expect(video.getAttribute("preload")).toBe("auto");
    expect(onStart).not.toHaveBeenCalled();
    act(() => video.dispatchEvent(new Event("ended")));
    act(() => video.dispatchEvent(new Event("ended")));
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(document.querySelector(".start-intro")).toBeNull();
  });
  it("跳过按钮、Escape / Enter / Space、出错都立即进创角，且只触发一次", async () => {
    for (const trigger of ["skip", "Escape", "Enter", " ", "error"]) {
      const onDone = vi.fn();
      act(() => root.render(<StartIntro onDone={onDone} skipLabel="跳过" ariaLabel="开场动画" />));
      await flush();
      if (trigger === "skip") act(() => host.querySelector(".start-intro-skip").click());
      else if (trigger === "error") act(() => host.querySelector("video").dispatchEvent(new Event("error")));
      else act(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: trigger })));
      act(() => host.querySelector(".start-intro-skip").click());
      act(() => host.querySelector("video").dispatchEvent(new Event("ended")));
      expect(onDone, trigger).toHaveBeenCalledTimes(1);
      act(() => root.render(<div />));
    }
  });
  it("播放策略：先有声，被拦就切静音再播；静音也播不了就直接进创角", async () => {
    const calls = [];
    const v = { muted: false, play: vi.fn(function play() { calls.push(this.muted); return calls.length === 1 ? Promise.reject(new Error("NotAllowedError")) : Promise.resolve(); }) };
    await playWithMutedFallback(v);
    expect(calls).toEqual([false, true]);
    expect(v.muted).toBe(true);

    window.HTMLMediaElement.prototype.play.mockImplementation(() => Promise.reject(new Error("NotAllowedError")));
    const onDone = vi.fn();
    act(() => root.render(<StartIntro onDone={onDone} skipLabel="跳过" ariaLabel="开场动画" />));
    await flush();
    expect(onDone).toHaveBeenCalledTimes(1);
  });
  it("系统要求减少动态效果：不放动画，直接进创角", () => {
    vi.spyOn(viewport, "prefersReducedMotion").mockReturnValue(true);
    const onStart = mountStart();
    act(() => [...host.querySelectorAll("button")].find((b) => b.textContent.includes("开始游戏")).click());
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(document.querySelector(".start-intro")).toBeNull();
  });
});
