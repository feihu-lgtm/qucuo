import { afterEach, describe, expect, it, vi } from "vitest";
import { settingsBackdropStyle, transitionDelay, waitMs, loadSettingsPanel } from "./settingsTransition.js";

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
