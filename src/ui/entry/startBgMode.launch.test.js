// @vitest-environment jsdom
// 开局随机首屏：每次整页加载只在非色开放画面里等概率挑一张写进存档，同一次访问只挑一次，绝不默认暴露色版
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  BATH_CG_ENABLED, ENABLED_START_BG_MODES, LAUNCH_START_BG_MODES, SENSUAL_START_BG_MODES,
  START_BG_MODE_KEY, pickLaunchStartBgMode, randomizeStartBgModeOnLaunch,
  readStartBgMode, resetLaunchPickForTests, startBgUrl,
} from "./startBgMode.js";

beforeEach(() => { window.localStorage.clear(); resetLaunchPickForTests(); });
afterEach(() => { vi.restoreAllMocks(); resetLaunchPickForTests(); });

describe.skipIf(BATH_CG_ENABLED)("开局随机选图（默认非色）", () => {
  it("开放六态画面；默认随机池只含非色五态且绝不暴露色版", () => {
    expect(ENABLED_START_BG_MODES).toEqual(["yuwei", "duoduoRain", "sutang", "sutangSensual", "meiduo", "maoerRoof"]);
    expect(SENSUAL_START_BG_MODES).toEqual(["sensual", "sutangSensual"]);
    expect(LAUNCH_START_BG_MODES).toEqual(["yuwei", "duoduoRain", "sutang", "meiduo", "maoerRoof"]);
    expect(startBgUrl("duoduoRain", "/qucuo/")).toBe("/qucuo/start-rig-duoduo-rain/duoduo-rain-fallback.webp");
    expect(startBgUrl("sutang", "/qucuo/")).toBe("/qucuo/start-cg/sutang-black.jpg");
    expect(startBgUrl("sutangSensual", "/qucuo/")).toBe("/qucuo/start-cg/sutang-sensual.png");
    expect(startBgUrl("meiduo", "/qucuo/")).toBe("/qucuo/start-cg/meiduo-dusk.jpg");
    expect(startBgUrl("maoerRoof", "/qucuo/")).toBe("/qucuo/start-rig-maoer-roof/maoer-roof-fallback.webp");
  });

  it("随机数按段落到非色五态；越界与非数一律夹回", () => {
    expect(pickLaunchStartBgMode(() => 0)).toBe("yuwei");
    expect(pickLaunchStartBgMode(() => 0.19)).toBe("yuwei");
    expect(pickLaunchStartBgMode(() => 0.2)).toBe("duoduoRain");
    expect(pickLaunchStartBgMode(() => 0.5)).toBe("sutang");
    expect(pickLaunchStartBgMode(() => 0.75)).toBe("meiduo");
    expect(pickLaunchStartBgMode(() => 0.8)).toBe("maoerRoof");
    expect(pickLaunchStartBgMode(() => 0.999)).toBe("maoerRoof");
    expect(pickLaunchStartBgMode(() => 1)).toBe("maoerRoof");
    expect(pickLaunchStartBgMode(() => -3)).toBe("yuwei");
    expect(pickLaunchStartBgMode(() => NaN)).toBe("yuwei");
  });

  it("整页加载挑一次并写进存档；同一次访问再调不重挑，读的是存档（含玩家手动切换后的色版）", () => {
    expect(randomizeStartBgModeOnLaunch(() => 0.55)).toBe("sutang");
    expect(window.localStorage.getItem(START_BG_MODE_KEY)).toBe("sutang");
    window.localStorage.setItem(START_BG_MODE_KEY, "sutangSensual"); // 玩家手动点了「切换」切到色肚子
    expect(randomizeStartBgModeOnLaunch(() => 0.1)).toBe("sutangSensual");
    expect(readStartBgMode()).toBe("sutangSensual");
  });

  it("五张非色开局图都会被挑到、色肚子零命中：均匀随机 5000 次各约占两成", () => {
    const counts = Object.fromEntries(ENABLED_START_BG_MODES.map((m) => [m, 0]));
    for (let i = 0; i < 5000; i += 1) counts[pickLaunchStartBgMode()] += 1;
    expect(counts.sutangSensual).toBe(0);
    for (const m of LAUNCH_START_BG_MODES) {
      expect(counts[m], m).toBeGreaterThan(800);
      expect(counts[m], m).toBeLessThan(1200);
    }
  });

  it("从游戏「返回主菜单」的刷新不抽签，保留此前选定的画面；普通整页加载照常抽签", () => {
    window.localStorage.setItem(START_BG_MODE_KEY, "meiduo");
    expect(randomizeStartBgModeOnLaunch(() => 0, { returning: true })).toBe("meiduo");
    expect(window.localStorage.getItem(START_BG_MODE_KEY)).toBe("meiduo");
    resetLaunchPickForTests();
    expect(randomizeStartBgModeOnLaunch(() => 0)).toBe("yuwei");
    expect(window.localStorage.getItem(START_BG_MODE_KEY)).toBe("yuwei");
  });

  it("存档写不进（无痕、配额满）也照样返回挑中的那张", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("quota"); });
    expect(randomizeStartBgModeOnLaunch(() => 0.9)).toBe("maoerRoof");
  });
});
