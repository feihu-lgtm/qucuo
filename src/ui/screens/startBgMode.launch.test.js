// @vitest-environment jsdom
// 开局随机二选一：每次整页加载在开放的画面里等概率挑一张写进存档，同一次访问只挑一次
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  BATH_CG_ENABLED, ENABLED_START_BG_MODES, START_BG_MODE_KEY, pickLaunchStartBgMode, randomizeStartBgModeOnLaunch,
  readStartBgMode, resetLaunchPickForTests, startBgUrl,
} from "./startBgMode.js";

beforeEach(() => { window.localStorage.clear(); resetLaunchPickForTests(); });
afterEach(() => { vi.restoreAllMocks(); resetLaunchPickForTests(); });

describe.skipIf(BATH_CG_ENABLED)("开局随机二选一", () => {
  it("开放的画面是余味与雨中朵朵", () => {
    expect(ENABLED_START_BG_MODES).toEqual(["yuwei", "duoduoRain"]);
    expect(startBgUrl("duoduoRain", "/qucuo/")).toBe("/qucuo/start-rig-duoduo-rain/duoduo-rain-fallback.webp");
  });

  it("随机数落在前半选余味、后半选雨中朵朵；越界与非数一律夹回", () => {
    expect(pickLaunchStartBgMode(() => 0)).toBe("yuwei");
    expect(pickLaunchStartBgMode(() => 0.49)).toBe("yuwei");
    expect(pickLaunchStartBgMode(() => 0.5)).toBe("duoduoRain");
    expect(pickLaunchStartBgMode(() => 0.999)).toBe("duoduoRain");
    expect(pickLaunchStartBgMode(() => 1)).toBe("duoduoRain");
    expect(pickLaunchStartBgMode(() => -3)).toBe("yuwei");
    expect(pickLaunchStartBgMode(() => NaN)).toBe("yuwei");
  });

  it("整页加载挑一次并写进存档；同一次访问再调不重挑，读的是存档（含玩家手动切换后的值）", () => {
    expect(randomizeStartBgModeOnLaunch(() => 0.8)).toBe("duoduoRain");
    expect(window.localStorage.getItem(START_BG_MODE_KEY)).toBe("duoduoRain");
    window.localStorage.setItem(START_BG_MODE_KEY, "yuwei"); // 玩家点了「切换」
    expect(randomizeStartBgModeOnLaunch(() => 0.8)).toBe("yuwei");
    expect(readStartBgMode()).toBe("yuwei");
  });

  it("两张都会被挑到：均匀随机 2000 次，各占四到六成", () => {
    let n = 0;
    for (let i = 0; i < 2000; i++) if (pickLaunchStartBgMode() === "duoduoRain") n++;
    expect(n).toBeGreaterThan(800);
    expect(n).toBeLessThan(1200);
  });

  it("从游戏「返回主菜单」的刷新不抽签，保留此前选定的画面；普通整页加载照常抽签", () => {
    window.localStorage.setItem(START_BG_MODE_KEY, "duoduoRain");
    expect(randomizeStartBgModeOnLaunch(() => 0, { returning: true })).toBe("duoduoRain");
    expect(window.localStorage.getItem(START_BG_MODE_KEY)).toBe("duoduoRain");
    resetLaunchPickForTests();
    expect(randomizeStartBgModeOnLaunch(() => 0)).toBe("yuwei");
    expect(window.localStorage.getItem(START_BG_MODE_KEY)).toBe("yuwei");
  });

  it("存档写不进（无痕、配额满）也照样返回挑中的那张", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("quota"); });
    expect(randomizeStartBgModeOnLaunch(() => 0.9)).toBe("duoduoRain");
  });
});
