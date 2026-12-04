// @vitest-environment jsdom
// v0.24.21 渲染/行为级守卫：「导入角色卡」入口全站下架——字符串守卫易绕过，
// 本套件直接渲染组件/派发键盘事件断言入口不存在、不可达。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import StartScreen from "./StartScreen.jsx";
import SettingsPanel from "./SettingsPanel.jsx";
import { uiStore, OVERLAY, initializeUiOverlays, openOverlay, closeOverlay } from "../../store/uiStore.js";
import { useGameStartupShortcut } from "../../app/hooks/useGameStartup.js";

// jsdom 环境 import.meta.url 失真，loadCopy 的 node fs 路径解析不到文件——
// 本套件断言对象是入口有无，文案内容无关，桩成短句即可。
vi.mock("../../copy/loadCopy.js", () => ({
  loadCopy: () => "（文案桩）",
}));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

function mount(node) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => { root.render(node); });
  return { host, root, unmount: () => { act(() => root.unmount()); host.remove(); } };
}

describe("导入角色卡入口渲染/行为级守卫（v0.24.21）", () => {
  it("① StartScreen「新的旅程」子面板：无导入文本、点遍所有项都不触发 onStartImportSelf", () => {
    // jsdom navigator.language 是 en-US——锁中文存储，免语言分支干扰断言
    window.localStorage.setItem("qucuo.entryLang", "zh");
    const onStartImportSelf = vi.fn();
    const m = mount(<StartScreen
      onStart={() => {}} onStartImportSelf={onStartImportSelf}
      onLoadSlot={() => {}} onOpenSettings={() => {}} onOpenCardImport={() => {}}
      onQuickBattle={() => {}} onTavernSim={() => {}} onExit={() => {}}
    />);
    const startBtn = [...m.host.querySelectorAll("button")].find((b) => b.textContent.includes("开始游戏"));
    expect(startBtn, "主菜单应有开始游戏").toBeTruthy();
    act(() => { startBtn.click(); });
    expect(m.host.textContent).not.toContain("导入角色卡");
    expect(m.host.textContent).not.toContain("当自己");
    for (const b of [...m.host.querySelectorAll("button")]) {
      act(() => { b.click(); });
    }
    expect(onStartImportSelf).not.toHaveBeenCalled();
    m.unmount();
  });

  it("② TopBar 渲染：全文本无「入册」，菜单点击不开 CARD_IMPORT 浮层", async () => {
    const { default: TopBar } = await import("../panels/TopBar.jsx");
    initializeUiOverlays();
    closeOverlay(OVERLAY.CARD_IMPORT);
    const m = mount(<TopBar
      zoneName="天都镇" dispatchCommand={(k, fn) => fn && fn()}
      autoSaveError={null} lastAutoSave={null}
      playerAvatarCustom="" setPlayerAvatarCustom={() => {}}
      AV_BASE="/" genderAvatar={{ 男: "", 女: "" }}
      turnControls={{ canAct: true }} addLog={() => {}}
    />);
    expect(m.host.textContent).not.toContain("入册");
    for (const b of [...m.host.querySelectorAll("button")]) {
      act(() => { b.click(); });
    }
    expect(uiStore.getState().open?.[OVERLAY.CARD_IMPORT] ?? false).toBe(false);
    m.unmount();
  });

  it("③ SettingsPanel 首页渲染：无「角色入册」卡", () => {
    const m = mount(<SettingsPanel
      cfg={{}} setCfg={() => {}} dispatchCommand={() => {}}
      onClose={() => {}} onOpenCardImport={() => {}}
      currentSnapshot={null} onLoadSnapshot={() => {}}
      varTree={{}} setVarTree={() => {}}
      initialTab={null} onSelectTab={() => {}}
      uiScale={1} setUiScale={() => {}} font="pixel" setFont={() => {}}
      narrator={{}} setNarrator={() => {}} getLiveBlockText={() => ""}
    />);
    expect(m.host.textContent).not.toContain("角色入册");
    expect(m.host.textContent).not.toContain("导入外部角色卡");
    m.unmount();
  });

  it("④ 快捷键行为：派发 keydown I，CARD_IMPORT 浮层不开", () => {
    initializeUiOverlays();
    closeOverlay(OVERLAY.CARD_IMPORT);
    function Harness() { useGameStartupShortcut(); return <div>h</div>; }
    const m = mount(<Harness />);
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "i", bubbles: true }));
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "I", bubbles: true }));
    });
    const open = uiStore.getState().open?.[OVERLAY.CARD_IMPORT] ?? uiStore.getState()[OVERLAY.CARD_IMPORT] ?? false;
    expect(Boolean(open)).toBe(false);
    m.unmount();
  });
});
