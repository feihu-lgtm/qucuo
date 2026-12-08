// @vitest-environment jsdom
// SwapText 无障碍测试：两面内容位于按钮子树之外，读屏器可读出原文；切换控件是真 button，带 aria-controls 与 aria-pressed。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import SwapText from "./SwapText.jsx";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host, root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

describe("SwapText 无障碍与双面切换", () => {
  it("内容区不在 button 子树内，按钮以 aria-controls 指向内容区并切换两面可读文本", () => {
    act(() => root.render(
      <SwapText
        className="log-reveal"
        faces={["苏唐与元朵朵低声说了几句。", "苏唐轻声道：「明日辰时去后山。」"]}
        labels={["低语", "原话"]}
      />,
    ));
    const btn = host.querySelector("button.swap-text-tag");
    const face = host.querySelector(".swap-text-face");
    expect(btn).toBeTruthy();
    expect(face).toBeTruthy();
    expect(btn.contains(face)).toBe(false);
    expect(face.id).toBeTruthy();
    expect(btn.getAttribute("aria-controls")).toBe(face.id);
    expect(btn.getAttribute("aria-pressed")).toBe("false");
    expect(btn.getAttribute("aria-label")).toBe("当前是低语，点一下换成原话");
    expect(face.textContent).toBe("苏唐与元朵朵低声说了几句。");

    act(() => btn.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(btn.getAttribute("aria-pressed")).toBe("true");
    expect(btn.getAttribute("aria-label")).toBe("当前是原话，点一下换成低语");
    expect(face.textContent).toBe("苏唐轻声道：「明日辰时去后山。」");
  });
});
