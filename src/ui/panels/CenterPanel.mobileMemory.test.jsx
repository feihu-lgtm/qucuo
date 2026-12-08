// @vitest-environment jsdom
// 手机端中栏「记忆」页可达性测试：窄屏隐藏桌面 header 时，手机视图切换条可进入记忆页并切回正文。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import MemoryBookView from "./center/MemoryBookView.jsx";
import { sessionUiStore, setCenterView, useSessionUi } from "../../store/sessionUiStore.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host, root;
beforeEach(() => {
  sessionUiStore.setState({ centerView: "story" });
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  sessionUiStore.setState({ centerView: "story" });
});

function MobileCenterHarness() {
  const centerView = useSessionUi((s) => s.centerView);
  return (
    <div data-mobile="true">
      <div className="mobile-center-view-bar" role="group" aria-label="江湖栏视图">
        <button type="button" className="center-view-tab" data-on={centerView === "story"} aria-pressed={centerView === "story"} onClick={() => setCenterView("story")}>正文</button>
        <button type="button" className="center-view-tab" data-on={centerView === "memory"} aria-pressed={centerView === "memory"} onClick={() => setCenterView("memory")}>记忆</button>
      </div>
      <MemoryBookView hidden={centerView !== "memory"} />
      <div data-part="story-pane" hidden={centerView !== "story"}>正文流</div>
    </div>
  );
}

describe("手机端中栏记忆页可达与返回", () => {
  it("CenterPanel 在 isMobile 时渲染非 .mobile-hide 的 .mobile-center-view-bar，含记忆与正文入口", () => {
    const src = readFileSync("src/ui/panels/CenterPanel.jsx", "utf8");
    expect(src).toContain('className="mobile-center-view-bar"');
    const barIdx = src.indexOf('className="mobile-center-view-bar"');
    const barChunk = src.slice(barIdx, barIdx + 800);
    expect(barChunk).toContain('setCenterView("memory")');
    expect(barChunk).toContain('setCenterView("story")');
    expect(readFileSync("src/ui/panels/mobileCenterViewBar.css", "utf8")).toContain(".mobile-center-view-bar");
  });

  it("点击记忆切换到记忆页，点击「回到正文」切回正文", () => {
    act(() => root.render(<MobileCenterHarness />));
    expect(host.querySelector('[data-part="memory-book"]')).toBeNull();

    const memBtn = [...host.querySelectorAll(".mobile-center-view-bar button")].find((b) => b.textContent === "记忆");
    act(() => memBtn.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(sessionUiStore.getState().centerView).toBe("memory");
    expect(host.querySelector('[data-part="memory-book"]')).toBeTruthy();

    const backBtn = host.querySelector(".memory-book-back");
    expect(backBtn.textContent).toBe("回到正文");
    act(() => backBtn.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(sessionUiStore.getState().centerView).toBe("story");
    expect(host.querySelector('[data-part="memory-book"]')).toBeNull();
  });
});
