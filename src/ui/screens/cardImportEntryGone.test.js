// v0.24.21 「导入角色卡」下架守卫：全站 UI 不得再暴露入册入口/可见交互。
// 底层解析与旧档兼容保留（CardImportScreen 文件仍在），但任何入口接线都不许回来。
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(p, "utf8");

describe("导入角色卡入口下架守卫（v0.24.21）", () => {
  it("首页开局子面板无「导入角色卡当自己」入口", () => {
    const s = read("src/ui/screens/StartScreen.jsx");
    expect(s.includes("onStartImportSelf?.()")).toBe(false);
    expect(/PanelItem[^]*importSelf/.test(s.split('panel === "start"')[1] || "")).toBe(false);
  });

  it("顶栏菜单无「入册」项", () => {
    const s = read("src/ui/panels/TopBar.jsx");
    expect(s.includes("角色入册：把外部角色卡导进曲措乡")).toBe(false);
    expect(s.includes("OVERLAY.CARD_IMPORT")).toBe(false);
  });

  it("设置页无「角色入册」行", () => {
    const s = read("src/ui/screens/SettingsPanel.jsx");
    expect(s.includes("__cards")).toBe(false);
    expect(s.includes("角色入册")).toBe(false);
  });

  it("快捷键 I 不再开入册", () => {
    const s = read("src/app/hooks/useGameStartup.js");
    expect(s.includes("OVERLAY.CARD_IMPORT")).toBe(false);
    expect(/key === "i"/.test(s) || /key === "I"/.test(s)).toBe(false);
  });

  it("底层解析与旧档兼容保留（不删文件、不动注册链）", () => {
    // 逆向守卫：下架是撤入口不是删功能——解析文件与注册链必须还在
    expect(read("src/ui/screens/CardImportScreen.jsx").length).toBeGreaterThan(1000);
    expect(read("src/app/hooks/useCardImportHandlers.js").length).toBeGreaterThan(500);
  });
});
