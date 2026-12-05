// DUNGEON-1 地宫插件可整体禁用：门面不触发地宫加载，建筑屏不挂 DUNGEON。
import { afterEach, describe, expect, it, vi } from "vitest";
import { createDungeonPlugin, isDungeonPluginEnabled } from "./dungeonPlugin.js";
import { BUILDING_TYPE } from "../../domain/data/buildings/qucuoBuildings.js";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("地宫插件门面", () => {
  it("默认启用；VITE_QUCUO_DISABLE_DUNGEON=1 时禁用", () => {
    expect(isDungeonPluginEnabled({})).toBe(true);
    expect(isDungeonPluginEnabled({ VITE_QUCUO_DISABLE_DUNGEON: "1" })).toBe(false);
    expect(isDungeonPluginEnabled({ VITE_QUCUO_DISABLE_DUNGEON: "0" })).toBe(true);
  });

  it("禁用时 loadScreen 为 null，启用时懒加载出地宫屏幕组件", async () => {
    expect(createDungeonPlugin({ enabled: false }).loadScreen).toBeNull();
    const mod = await createDungeonPlugin({ enabled: true }).loadScreen();
    expect(typeof mod.default).toBe("function");
  });

  it("禁用插件后建筑屏不挂 DUNGEON，其余建筑屏照常", async () => {
    vi.stubEnv("VITE_QUCUO_DISABLE_DUNGEON", "1");
    vi.resetModules();
    const { BUILDING_SCREENS, renderBuildingScreen } = await import("../panels/buildingScreens.jsx");
    expect(BUILDING_SCREENS[BUILDING_TYPE.DUNGEON]).toBeUndefined();
    expect(renderBuildingScreen(BUILDING_TYPE.DUNGEON, {})).toBeNull();
    expect(typeof BUILDING_SCREENS[BUILDING_TYPE.KITCHEN]).toBe("function");
  });

  it("启用时建筑屏挂 DUNGEON", async () => {
    vi.stubEnv("VITE_QUCUO_DISABLE_DUNGEON", "0");
    vi.resetModules();
    const { BUILDING_SCREENS } = await import("../panels/buildingScreens.jsx");
    expect(typeof BUILDING_SCREENS[BUILDING_TYPE.DUNGEON]).toBe("function");
  });
});
