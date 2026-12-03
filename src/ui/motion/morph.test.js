import { describe, expect, it, vi } from "vitest";
import { beginPanelMorph, finishPanelMorph, revealFrom, revealInsets } from "./flip.js";

const win = (reduce = false) => ({
  matchMedia: () => ({ matches: reduce }),
  document: { documentElement: {} },
  getComputedStyle: () => ({ getPropertyValue: () => "" }),
});

function fakePanel(rect) {
  const attrs = {};
  return {
    rect,
    attrs,
    isConnected: true,
    offsetWidth: 0,
    getBoundingClientRect() { return this.rect; },
    getAnimations: () => [],
    animate: vi.fn((keyframes, options) => ({ keyframes, options })),
    setAttribute: (k, v) => { attrs[k] = v; },
    removeAttribute: (k) => { delete attrs[k]; },
  };
}

describe("flip.revealInsets", () => {
  it("变大时给出从旧矩形出发的裁切量", () => {
    expect(revealInsets({ left: 20, top: 30, width: 100, height: 50 }, { left: 10, top: 10, width: 200, height: 200 }))
      .toEqual({ top: 20, right: 90, bottom: 130, left: 10 });
  });
  it("变小或不变时不裁切", () => {
    expect(revealInsets({ left: 0, top: 0, width: 200, height: 200 }, { left: 10, top: 10, width: 100, height: 100 })).toBeNull();
    expect(revealInsets(null, {})).toBeNull();
  });
});

describe("flip.revealFrom", () => {
  it("用 clip-path 揭示到 inset(0)，时长取 --cont-menu", () => {
    const panel = fakePanel({ left: 0, top: 0, width: 300, height: 400 });
    const anim = revealFrom(panel, { left: 0, top: 0, width: 300, height: 200 }, { win: win() });
    expect(anim.keyframes[0].clipPath).toBe("inset(0px 0px 200px 0px)");
    expect(anim.keyframes[1].clipPath).toBe("inset(0px 0px 0px 0px)");
    expect(anim.options).toMatchObject({ duration: 280, id: "cont-reveal" });
  });
  it("减少动态效果下不揭示", () => {
    const panel = fakePanel({ left: 0, top: 0, width: 300, height: 400 });
    expect(revealFrom(panel, { left: 0, top: 0, width: 300, height: 200 }, { win: win(true) })).toBeNull();
  });
});

describe("flip.beginPanelMorph / finishPanelMorph", () => {
  it("从触发元素找到面板；提交后打 data-morph 并揭示", () => {
    const panel = fakePanel({ left: 0, top: 0, width: 300, height: 200 });
    const trigger = { closest: (sel) => (sel === ".ui-modal-panel" ? panel : null) };
    expect(beginPanelMorph(trigger)).toBe(panel);
    panel.rect = { left: 0, top: 0, width: 300, height: 360 };
    const anim = finishPanelMorph({ win: win() });
    expect(panel.attrs["data-morph"]).toBe("on");
    expect(anim.options.id).toBe("cont-reveal");
  });
  it("没有 begin 过时 finish 无动作（首次挂载、Esc 返回）", () => {
    expect(finishPanelMorph({ win: win() })).toBeNull();
  });
  it("找不到面板时不登记", () => {
    expect(beginPanelMorph({ closest: () => null })).toBeNull();
    expect(beginPanelMorph(undefined)).toBeNull();
    expect(finishPanelMorph({ win: win() })).toBeNull();
  });
  it("面板已脱离文档时放弃", () => {
    const panel = fakePanel({ left: 0, top: 0, width: 10, height: 10 });
    beginPanelMorph({ closest: () => panel });
    panel.isConnected = false;
    expect(finishPanelMorph({ win: win() })).toBeNull();
  });
});
