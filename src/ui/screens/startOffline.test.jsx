// @vitest-environment jsdom
// 开局浴池两张首图（classic、sensual）与点「开始游戏」的开场动画暂时下线（开关在 startBgMode.js）：
// 首页只剩余味夜窗、不出「切换」按钮、不挂两张浴池底图；开始游戏直接进创角；
// 旧档里记的 classic / sensual 退回余味；游戏内瑶池 CG 指名要 classic 首图照样给得出。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import StartScreen from "./StartScreen.jsx";
import {
  BATH_CG_ENABLED, DEFAULT_START_BG_MODE, ENABLED_START_BG_MODES, START_BG_MODE_KEY, START_INTRO_ENABLED,
  nextStartBgMode, readStartBgMode, startBgUrl, writeStartBgMode,
} from "../entry/startBgMode.js";

vi.mock("../../copy/loadCopy.js", () => ({ loadCopy: () => "（文案桩）" }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const BASE = import.meta.env.BASE_URL;

let host, root;
beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem("qucuo.entryLang", "zh");
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); vi.restoreAllMocks(); });

describe.skipIf(BATH_CG_ENABLED)("浴池首图下线", () => {
  it("开放余味、雨中朵朵、苏唐（黑肚子/色肚子）、梅朵定妆与猫儿姑娘屋檐六态；旧档的 classic / sensual 退回余味，也写不进去", () => {
    expect(ENABLED_START_BG_MODES).toEqual(["yuwei", "duoduoRain", "sutang", "sutangSensual", "meiduo", "maoerRoof"]);
    expect(DEFAULT_START_BG_MODE).toBe("yuwei");
    window.localStorage.setItem(START_BG_MODE_KEY, "classic");
    expect(readStartBgMode()).toBe("yuwei");
    expect(writeStartBgMode("sensual")).toBe(false);
    expect(nextStartBgMode("yuwei")).toBe("duoduoRain");
    expect(nextStartBgMode("duoduoRain")).toBe("sutang");
    expect(nextStartBgMode("sutang")).toBe("sutangSensual");
    expect(nextStartBgMode("sutangSensual")).toBe("meiduo");
    expect(nextStartBgMode("meiduo")).toBe("maoerRoof");
    expect(nextStartBgMode("maoerRoof")).toBe("yuwei");
  });

  it("游戏内瑶池 CG 指名要 classic 首图照样给得出（仓库资源留着）", () => {
    expect(startBgUrl("classic")).toBe(`${BASE}start-bg.png`);
    expect(startBgUrl("sensual")).toBe(`${BASE}start-bg-sensual.png`);
  });

  it("首页：不挂两张浴池底图，「切换」按钮按六态往返，旧档退回余味", () => {
    window.localStorage.setItem(START_BG_MODE_KEY, "sensual");
    act(() => root.render(<StartScreen onStart={() => {}} onLoadSlot={() => {}} onOpenSettings={() => {}} onOpenCardImport={() => {}} onQuickBattle={() => {}} onTavernSim={() => {}} onExit={() => {}} />));
    expect(host.querySelector('.start-screen-backdrop[data-bg="classic"]')).toBeNull();
    expect(host.querySelector('.start-screen-backdrop[data-bg="sensual"]')).toBeNull();
    expect(host.querySelectorAll("button.start-bg-toggle")).toHaveLength(1);
    expect(host.querySelector(".start-screen-root").getAttribute("data-scene")).toBe("yuwei");
    expect(host.querySelector('.start-screen-backdrop[data-bg="yuwei"]').getAttribute("data-on")).toBe("true");
    const toggle = () => host.querySelector("button.start-bg-toggle").click();
    act(() => toggle());
    expect(host.querySelector(".start-screen-root").getAttribute("data-scene")).toBe("duoduoRain");
    act(() => toggle());
    expect(host.querySelector(".start-screen-root").getAttribute("data-scene")).toBe("sutang");
    expect(host.querySelector('.start-screen-backdrop[data-bg="sutang"]').getAttribute("data-on")).toBe("true");
    act(() => toggle());
    expect(host.querySelector(".start-screen-root").getAttribute("data-scene")).toBe("sutangSensual");
    expect(host.querySelector('.start-screen-backdrop[data-bg="sutangSensual"]').getAttribute("data-on")).toBe("true");
    act(() => toggle());
    expect(host.querySelector(".start-screen-root").getAttribute("data-scene")).toBe("meiduo");
    expect(host.querySelector('.start-screen-backdrop[data-bg="meiduo"]').getAttribute("data-on")).toBe("true");
    act(() => toggle());
    expect(host.querySelector(".start-screen-root").getAttribute("data-scene")).toBe("maoerRoof");
    expect(host.querySelector('.start-screen-backdrop[data-bg="maoerRoof"]').getAttribute("data-on")).toBe("true");
    act(() => toggle());
    expect(host.querySelector(".start-screen-root").getAttribute("data-scene")).toBe("yuwei");
  });
});

describe.skipIf(START_INTRO_ENABLED)("开场动画下线", () => {
  it("点「开始游戏」直接进创角，不挂动画层", () => {
    const onStart = vi.fn();
    act(() => root.render(<StartScreen onStart={onStart} onLoadSlot={() => {}} onOpenSettings={() => {}} onOpenCardImport={() => {}} onQuickBattle={() => {}} onTavernSim={() => {}} onExit={() => {}} />));
    act(() => [...host.querySelectorAll("button")].find((b) => b.textContent.includes("开始游戏")).click());
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(document.querySelector(".start-intro")).toBeNull();
  });
});
