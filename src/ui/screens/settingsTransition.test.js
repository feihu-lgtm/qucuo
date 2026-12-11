import { afterEach, describe, expect, it, vi } from "vitest";
import { bloomOrigin, centerReach, farthestCorner, settingsBackdropStyle, transitionDelay, waitMs, loadSettingsPanel } from "./settingsTransition.js";

afterEach(() => vi.unstubAllGlobals());

describe("settingsTransition", () => {
  it("减少动效时不等，否则按给定时长", () => {
    vi.stubGlobal("window", { matchMedia: () => ({ matches: true }) });
    expect(transitionDelay(240)).toBe(0);
    vi.stubGlobal("window", { matchMedia: () => ({ matches: false }) });
    expect(transitionDelay(240)).toBe(240);
  });

  it("预铺层、舞台与设置遮罩共用同一张底：压暗层叠在首页 CG 上", () => {
    const { backgroundImage } = settingsBackdropStyle("yuwei");
    expect(backgroundImage.startsWith("linear-gradient(var(--settings-dim), var(--settings-dim)), ")).toBe(true);
    expect(backgroundImage).toContain("start-rig-yuwei/yuwei-fallback.png");
  });

  it("SettingsPanel 再导出的是同一个函数", async () => {
    const panel = await loadSettingsPanel();
    expect(panel.settingsBackdropStyle).toBe(settingsBackdropStyle);
  });

  it("墨晕圆心取点击元素中心；拿不到元素时取屏幕中心", () => {
    const event = { currentTarget: { getBoundingClientRect: () => ({ left: 10, top: 100, width: 81, height: 41 }) } };
    expect(bloomOrigin(event)).toEqual({ x: 51, y: 121 });
    vi.stubGlobal("window", { innerWidth: 390, innerHeight: 693 });
    expect(bloomOrigin(undefined)).toEqual({ x: 195, y: 347 });
  });

  it("墨晕半径取圆心到最远视口角的距离", () => {
    vi.stubGlobal("window", { innerWidth: 300, innerHeight: 400 });
    expect(farthestCorner(0, 0)).toBe(500);
    expect(farthestCorner(150, 200)).toBe(250);
    expect(centerReach()).toBe(250);
  });

  it("waitMs 按时长兑现", async () => {
    vi.useFakeTimers();
    let done = false;
    waitMs(100).then(() => { done = true; });
    await vi.advanceTimersByTimeAsync(99);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(done).toBe(true);
    vi.useRealTimers();
  });
});
