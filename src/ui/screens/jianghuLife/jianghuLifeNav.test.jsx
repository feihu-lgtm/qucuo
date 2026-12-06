// @vitest-environment jsdom
// 江湖一生总账 ↔ 人物关系页双向跳转（Review 修：从人物关系页打开总账时，总账被同档靠后的人物关系页压住）。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OVERLAY, closeAll, uiStore } from "../../../store/uiStore.js";
import { sessionUiStore } from "../../../store/sessionUiStore.js";
import CharacterPage from "../CharacterPage.jsx";
import { openCharacterFromLedger, openLedgerFromCharacterPage } from "./jianghuLifeNav.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// jsdom 下 import.meta.url 不是 file:，文案加载器按 node 路径读会失败：改从仓库相对路径读同一份文案。
vi.mock("../../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});

const overlays = () => uiStore.getState().overlays;
const target = () => sessionUiStore.getState().characterPageTarget;

beforeEach(() => { closeAll(); sessionUiStore.setState({ characterPageTarget: null }); });

describe("总账与人物关系页双向跳转", () => {
  it("人物关系 → 总账：先关人物关系页，总账不会被压在底下", () => {
    uiStore.getState().openOverlay(OVERLAY.CHARACTER_PAGE);
    openLedgerFromCharacterPage();
    expect(overlays()).toEqual([OVERLAY.JIANGHU_LIFE]);
    expect(target()).toBeNull();
  });

  it("总账「备礼登门」→ 人物关系：总账留着、人物关系定位到对方叠在上面；再点回总账只剩总账", () => {
    uiStore.getState().openOverlay(OVERLAY.JIANGHU_LIFE);
    openCharacterFromLedger({ counterpart: "鱼定村老孙" });
    expect(overlays()).toEqual([OVERLAY.JIANGHU_LIFE, OVERLAY.CHARACTER_PAGE]);
    expect(target()).toBe("鱼定村老孙");
    openLedgerFromCharacterPage();
    expect(overlays()).toEqual([OVERLAY.JIANGHU_LIFE]);
  });

  it("GlobalOverlays 同档顺序：总账排在人物关系页之前（叠开时人物关系在上），两边都接上跳转函数", () => {
    const src = readFileSync("src/ui/panels/GlobalOverlays.jsx", "utf8");
    const ledgerAt = src.indexOf("show: showJianghuLife");
    const charAt = src.indexOf("show: showCharacterPage");
    expect(ledgerAt).toBeGreaterThan(-1);
    expect(ledgerAt).toBeLessThan(charAt);
    expect(src).toContain("onRepay={openCharacterFromLedger}");
  });
});

describe("人物关系页里的总账入口（渲染级）", () => {
  let host, root;
  beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
  afterEach(() => { act(() => root.unmount()); host.remove(); });

  it("点「江湖一生 · 总账」关掉人物关系页、打开总账", () => {
    uiStore.getState().openOverlay(OVERLAY.CHARACTER_PAGE);
    act(() => root.render(<CharacterPage varTree={{ 角色: { 鱼定村老孙: { 好感度: 76 } } }} claimedMilestones={[]} onClose={() => {}} />));
    const btn = [...document.querySelectorAll("button")].find((b) => b.textContent.includes("江湖一生 · 总账"));
    expect(btn).toBeTruthy();
    act(() => btn.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(overlays()).toEqual([OVERLAY.JIANGHU_LIFE]);
  });
});
