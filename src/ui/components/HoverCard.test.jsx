// @vitest-environment jsdom
// 悬停浮卡定位：在 data-hover-align 栏里左缘对齐该栏、右侧不够就收窄；没有对齐栏沿用旧口径。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, beforeEach, afterEach } from "vitest";
import HoverCard from "./HoverCard.jsx";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const rect = (left, width) => ({ left, right: left + width, top: 100, bottom: 120, width, height: 20, x: left, y: 100 });
const enter = (el) => {
  const Ctor = window.PointerEvent || window.MouseEvent;
  const e = new Ctor("pointerover", { bubbles: true, cancelable: true });
  Object.defineProperty(e, "pointerType", { value: "mouse" });
  act(() => { el.dispatchEvent(e); });
};

describe("HoverCard 定位", () => {
  let host; let root; let widthDesc; const vw = window.innerWidth;
  beforeEach(() => {
    host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host);
    widthDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetWidth");
    window.innerWidth = 352;
  });
  afterEach(() => {
    act(() => root.unmount()); host.remove(); window.innerWidth = vw;
    if (widthDesc) Object.defineProperty(HTMLElement.prototype, "offsetWidth", widthDesc);
    else delete HTMLElement.prototype.offsetWidth;
  });
  const mount = (aligned, cardWidth) => {
    Object.defineProperty(HTMLElement.prototype, "offsetWidth", { configurable: true, get() { return cardWidth; } });
    act(() => root.render(
      <div className="col" {...(aligned ? { "data-hover-align": "" } : {})}><HoverCard card={<b>卡</b>}>触发</HoverCard></div>,
    ));
    host.querySelector(".col").getBoundingClientRect = () => rect(80, 260);
    const trigger = host.querySelector(".hover-card-trigger");
    trigger.getBoundingClientRect = () => rect(200, 40);
    enter(trigger);
    return document.querySelector(".hover-card");
  };

  it("对齐栏里：左缘贴栏左缘，右侧放不下就收窄，不整张左移", () => {
    const card = mount(true, 260);
    expect(card.style.left).toBe("80px");
    expect(card.style.maxWidth).toBe("260px");
  });

  it("没有对齐栏：贴触发区左缘，放不下再左移（旧口径）", () => {
    const card = mount(false, 300);
    expect(card.style.left).toBe("40px");
  });
});
