// @vitest-environment jsdom
// 首页元朵朵花池双版首图（默认 classic）+ 右下单个「切换」按钮 + 点「开始游戏」全屏开场原片。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import StartScreen from "./StartScreen.jsx";
import CharacterCreate from "./CharacterCreate.jsx";
import StartIntro, { playWithMutedFallback } from "./StartIntro.jsx";
import {
  DEFAULT_START_BG_MODE, START_BG_MODE_KEY, readStartBgMode, startBgStyle, startBgUrl, writeStartBgMode,
} from "./startBgMode.js";
import { ENTRY_COPY } from "../i18n/entryCopy.js";
import * as viewport from "../../utils/viewport.js";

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
  it("默认 classic → start-bg.png；sensual → start-bg-sensual.png；路径走 BASE", () => {
    expect(DEFAULT_START_BG_MODE).toBe("classic");
    expect(readStartBgMode()).toBe("classic");
    expect(startBgUrl("classic")).toBe(`${BASE}start-bg.png`);
    expect(startBgUrl("sensual")).toBe(`${BASE}start-bg-sensual.png`);
    expect(startBgUrl("bogus")).toBe(`${BASE}start-bg.png`);
    expect(startBgUrl("sensual", "/qucuo/")).toBe("/qucuo/start-bg-sensual.png");
    expect(startBgStyle("classic", "/qucuo/")).toEqual({ backgroundImage: "url('/qucuo/start-bg.png')" });
  });
  it("读写兜底：非法值退回默认；localStorage 抛错时读回默认、写返回 false 不炸", () => {
    window.localStorage.setItem(START_BG_MODE_KEY, "weird");
    expect(readStartBgMode()).toBe("classic");
    expect(writeStartBgMode("sensual")).toBe(true);
    expect(readStartBgMode()).toBe("sensual");
    expect(writeStartBgMode("weird")).toBe(false);
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("private mode"); });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("quota"); });
    expect(readStartBgMode()).toBe("classic");
    expect(writeStartBgMode("sensual")).toBe(false);
  });
});

describe("首页「切换」按钮", () => {
  it("默认 classic；单个按钮，文案「切换」，中性 aria-label / title；点击往返两版背景并写入 localStorage", () => {
    mountStart();
    const btn = switchBtn();
    expect(btn).toBeTruthy();
    expect(host.querySelectorAll("button.start-bg-toggle")).toHaveLength(1);
    expect(host.querySelector('.start-bg-toggle[role="group"]')).toBeNull();
    expect(btn.getAttribute("type")).toBe("button");
    expect(btn.textContent).toBe("切换");
    expect(btn.getAttribute("aria-label")).toBe("切换首页画面");
    expect(btn.getAttribute("title")).toBe("切换首页画面");
    expect(btn.getAttribute("aria-pressed")).toBe("false");
    expect(shown().dataset.bg).toBe("classic");
    expect(shown().style.backgroundImage).toContain(`${BASE}start-bg.png`);

    act(() => btn.click());
    expect(shown().dataset.bg).toBe("sensual");
    expect(shown().style.backgroundImage).toContain(`${BASE}start-bg-sensual.png`);
    expect(window.localStorage.getItem(START_BG_MODE_KEY)).toBe("sensual");
    expect(switchBtn().getAttribute("aria-pressed")).toBe("true");
    expect(switchBtn().textContent).toBe("切换");

    act(() => switchBtn().click());
    expect(shown().dataset.bg).toBe("classic");
    expect(window.localStorage.getItem(START_BG_MODE_KEY)).toBe("classic");
    expect(switchBtn().getAttribute("aria-pressed")).toBe("false");
    // 两层叠放，切换只换 data-on（交叉淡入），不卸载图层
    expect(host.querySelectorAll(".start-screen-backdrop")).toHaveLength(2);
  });
  it("页面可见文案、aria-label、title 里没有旧的二选一字样（中英两种模式）", () => {
    const banned = /色|Allure|Classic/;
    for (const lang of ["zh", "en"]) {
      window.localStorage.setItem("qucuo.entryLang", lang);
      act(() => root.unmount());
      root = createRoot(host);
      mountStart();
      expect(host.textContent, lang).not.toMatch(banned);
      for (const el of host.querySelectorAll("[aria-label], [title]")) {
        expect(`${el.getAttribute("aria-label") || ""}${el.getAttribute("title") || ""}`, lang).not.toMatch(banned);
      }
    }
    expect(switchBtn().textContent).toBe("Switch");
    expect(switchBtn().getAttribute("aria-label")).toBe("Switch scene");
    expect(switchBtn().getAttribute("title")).toBe("Switch scene");
  });
  it("记住的 sensual：再进首页直接显示 sensual；localStorage 不可用时照样渲染默认 classic", () => {
    window.localStorage.setItem(START_BG_MODE_KEY, "sensual");
    mountStart();
    expect(shown().dataset.bg).toBe("sensual");
    expect(switchBtn().getAttribute("aria-pressed")).toBe("true");
    act(() => root.unmount());
    root = createRoot(host);
    vi.spyOn(Storage.prototype, "getItem").mockImplementation((k) => { if (k === START_BG_MODE_KEY) throw new Error("x"); return null; });
    mountStart();
    expect(shown().dataset.bg).toBe("classic");
  });
  it("文案：中英键一致，旧键已清理，SSR 输出单个按钮", () => {
    const html = renderToStaticMarkup(<StartScreen onStart={() => {}} onLoadSlot={() => {}} onOpenSettings={() => {}} onExit={() => {}} />);
    expect(html).toMatch(/<button type="button" class="start-bg-toggle" data-mode="classic" aria-pressed="false" aria-label="[^"]+" title="[^"]+">[^<]+<\/button>/);
    expect(ENTRY_COPY.zh).toMatchObject({ bgSwitch: "切换", bgSwitchLabel: "切换首页画面", introSkip: "跳过" });
    expect(ENTRY_COPY.en).toMatchObject({ bgSwitch: "Switch", bgSwitchLabel: "Switch scene", introSkip: "Skip" });
    for (const lang of ["zh", "en"]) {
      for (const dead of ["bgModeAria", "bgModeTitle", "bgSensual", "bgClassic"]) expect(ENTRY_COPY[lang], `${lang}.${dead}`).not.toHaveProperty(dead);
    }
    expect(Object.keys(ENTRY_COPY.zh).sort()).toEqual(Object.keys(ENTRY_COPY.en).sort());
  });
});

describe("创角背景同步", () => {
  it("默认 start-bg.png；首页切到 sensual 后创角读 start-bg-sensual.png、切回读 start-bg.png；保持深压暗", () => {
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
    expect(bgOf()).toContain(`${BASE}start-bg.png`);
  });
});

describe("开始游戏 → 全屏开场原片", () => {
  it("点「开始游戏」渲染动画层（原片 + classic 首图做海报、playsInline、preload）；播完调 onStart 且只一次", async () => {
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
