// @vitest-environment jsdom
// 开场卷首：等图期间是元朵朵转圈圈；逐字落下，点一下先补全再翻页；跳过与 Esc 直接入局。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";

vi.mock("./openingAssets.js", () => ({
  INTRO_IMAGES: ["/intro-1.webp", "/intro-2.webp"],
  decodeImage: () => Promise.resolve(true),
  preloadOpening: () => Promise.resolve([]),
}));
const { default: OpeningSequence } = await import("./OpeningSequence.jsx");

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe("开场卷首", () => {
  let host; let root;
  beforeEach(() => { vi.useFakeTimers(); host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
  afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers(); });
  const flush = async () => { await act(async () => { await Promise.resolve(); await Promise.resolve(); }); };

  it("先是转圈圈，图好了开演；逐字、补全、翻页、末张淡出入局", async () => {
    const onFinish = vi.fn();
    act(() => root.render(<OpeningSequence onFinish={onFinish} playerName="测试客" />));
    expect(host.querySelector(".loading-emblem")).not.toBeNull();
    await flush();
    const seq = host.querySelector(".opening-seq");
    expect(seq).not.toBeNull();
    act(() => { vi.advanceTimersByTime(55 * 3); });
    expect(host.querySelector(".opening-seq-typed").textContent.length).toBeGreaterThan(0);
    expect(host.querySelector(".opening-seq-rest").textContent.length).toBeGreaterThan(0);
    act(() => { seq.click(); }); // 补全
    expect(host.querySelector(".opening-seq-rest").textContent).toBe("");
    act(() => { seq.click(); }); // 翻到第二张
    expect(host.querySelector('.opening-seq-layer[data-slide="1"]').hasAttribute("data-on")).toBe(true);
    act(() => { vi.advanceTimersByTime(55 * 200); });
    expect(host.querySelector(".opening-seq-typed").textContent).toContain("测试客 启");
    act(() => { seq.click(); }); // 末张点完
    expect(seq.hasAttribute("data-leaving")).toBe(true);
    act(() => { vi.advanceTimersByTime(800); });
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it("跳过与 Esc 直接入局，只入一次", async () => {
    const onFinish = vi.fn();
    act(() => root.render(<OpeningSequence onFinish={onFinish} />));
    await flush();
    act(() => { host.querySelector(".opening-seq-skip").click(); });
    act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); });
    act(() => { vi.advanceTimersByTime(800); });
    expect(onFinish).toHaveBeenCalledTimes(1);
  });
});
