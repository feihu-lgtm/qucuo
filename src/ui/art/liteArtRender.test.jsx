// @vitest-environment jsdom
// v0.24.18 渲染级回归：轻量版开关切换后，已挂载组件的立绘 img src 必须即时跟着变。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, beforeEach, afterEach } from "vitest";
import DuelTopBar from "../screens/duel/DuelTopBar.jsx";
import ArtTierToggle from "../components/ArtTierToggle.jsx";
import { setArtTier, sessionUiStore } from "../../store/sessionUiStore.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe("轻量版开关渲染级即时生效（v0.24.18）", () => {
  let host; let root;
  beforeEach(() => {
    setArtTier("normal");
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });
  afterEach(() => { act(() => root.unmount()); host.remove(); setArtTier("normal"); });

  it("已挂载的决斗顶条立绘随开关切换改 img src（lite ↔ 常服）", () => {
    const npc = { name: "立春·折柳剑" };
    act(() => {
      root.render(<DuelTopBar npc={npc} playerHp={[10, 10]} playerEnergy={[3, 3]} npcHp={[9, 9]} npcEnergy={[2, 2]} round={1} />);
    });
    const img = () => host.querySelector("img.npc-ava-img");
    expect(img(), "立绘应落像（非单字印章）").toBeTruthy();
    const clothed = img().getAttribute("src");
    expect(clothed).toContain(encodeURIComponent("立春·折柳剑") + ".webp");
    expect(clothed).not.toContain("lite");
    // 开开关——不重挂组件，已挂载的 img src 必须即时变
    act(() => { setArtTier("lite"); });
    const lite = img().getAttribute("src");
    expect(lite).toContain(encodeURIComponent("立春·折柳剑·lite") + ".webp");
    // 关回去再变回常服
    act(() => { setArtTier("normal"); });
    expect(img().getAttribute("src")).toBe(clothed);
  });


  it("立绘处按钮点击后同屏立绘即时变化（v0.24.18 主人口径）", () => {
    const npc = { name: "立春·折柳剑" };
    act(() => {
      root.render(<>
        <ArtTierToggle />
        <DuelTopBar npc={npc} playerHp={[10, 10]} playerEnergy={[3, 3]} npcHp={[9, 9]} npcEnergy={[2, 2]} round={1} />
      </>);
    });
    const img = () => host.querySelector("img.npc-ava-img");
    const btn = host.querySelector("[data-art-tier-toggle]");
    expect(btn).toBeTruthy();
    const before = img().getAttribute("src");
    expect(btn.textContent).toBe("常服");
    act(() => { btn.click(); });
    expect(img().getAttribute("src")).not.toBe(before);
    expect(img().getAttribute("src")).toContain(encodeURIComponent("立春·折柳剑·lite") + ".webp");
    expect(btn.textContent).toBe("清凉");
    // v0.24.20 三档：再点进 v3——立春·折柳剑无 V3 图，回退清凉版不动；再点回常服
    act(() => { btn.click(); });
    expect(btn.textContent).toBe("更清凉");
    expect(img().getAttribute("src")).toContain(encodeURIComponent("立春·折柳剑·lite") + ".webp");
    act(() => { btn.click(); });
    expect(btn.textContent).toBe("常服");
    expect(img().getAttribute("src")).toBe(before);
  });

  it("开关状态确已翻转（前置 sanity）", () => {
    expect(sessionUiStore.getState().artTier === "lite").toBe(false);
    act(() => { setArtTier("lite"); });
    expect(sessionUiStore.getState().artTier === "lite").toBe(true);
  });
});
