import { describe, expect, it, vi } from "vitest";
import {
  capture, consumeCapture, currentMarker, invert, isNegligible, markerKeyframes, parseMatrix, play, slideMarker, takeOver,
} from "./flip.js";

function fakeAnimation(id) {
  return { id, cancel: vi.fn() };
}

function fakeElement({ rect = { left: 0, top: 0, width: 100, height: 20 }, animations = [] } = {}) {
  const props = {};
  return {
    rect,
    animations,
    props,
    getBoundingClientRect() { return this.rect; },
    getAnimations() { return this.animations; },
    animate: vi.fn((keyframes, options) => ({ keyframes, options })),
    style: { setProperty: (name, value) => { props[name] = value; } },
  };
}

function fakeWindow({ reduce = false, transform = "none" } = {}) {
  return {
    matchMedia: () => ({ matches: reduce }),
    document: { documentElement: {} },
    getComputedStyle: () => ({ transform, getPropertyValue: () => "" }),
  };
}

describe("flip.invert / isNegligible", () => {
  it("算出位移与缩放", () => {
    const inv = invert({ left: 10, top: 20, width: 50, height: 10 }, { left: 0, top: 0, width: 100, height: 20 });
    expect(inv).toEqual({ dx: 10, dy: 20, sx: 0.5, sy: 0.5 });
  });
  it("宽高为 0 时缩放取 1", () => {
    expect(invert({ left: 0, top: 0, width: 5, height: 5 }, { left: 0, top: 0, width: 0, height: 0 }).sx).toBe(1);
  });
  it("缺一端返回 null，且视为可忽略", () => {
    expect(invert(null, { left: 0 })).toBeNull();
    expect(isNegligible(null)).toBe(true);
    expect(isNegligible({ dx: 0.2, dy: -0.1, sx: 1, sy: 1.001 })).toBe(true);
    expect(isNegligible({ dx: 3, dy: 0, sx: 1, sy: 1 })).toBe(false);
  });
});

describe("flip.takeOver / capture", () => {
  it("先读当前帧，再只取消本层（cont-）动画", () => {
    const own = fakeAnimation("cont-flip");
    const other = fakeAnimation("motion-ink");
    const el = fakeElement({ rect: { left: 7, top: 8, width: 9, height: 10 }, animations: [own, other] });
    const rect = takeOver(el);
    expect(rect).toMatchObject({ left: 7, top: 8, width: 9, height: 10 });
    expect(own.cancel).toHaveBeenCalledTimes(1);
    expect(other.cancel).not.toHaveBeenCalled();
  });
  it("capture 的矩形只能取一次，并受 TTL 约束", () => {
    const el = fakeElement();
    capture("k", el);
    expect(consumeCapture("k")).not.toBeNull();
    expect(consumeCapture("k")).toBeNull();
    capture("old", el);
    expect(consumeCapture("old", 600, Date.now() + 10_000)).toBeNull();
  });
});

describe("flip.play", () => {
  it("非减少动态效果：播放 transform 反向变换到 none", () => {
    const el = fakeElement({ rect: { left: 0, top: 0, width: 100, height: 20 } });
    const anim = play(el, { left: 0, top: 40, width: 100, height: 20 }, { win: fakeWindow() });
    expect(anim.keyframes[0].transform).toBe("translate(0px, 40px) scale(1, 1)");
    expect(anim.keyframes[1].transform).toBe("none");
    expect(anim.options).toMatchObject({ duration: 240, id: "cont-flip" });
  });
  it("减少动态效果：只有 opacity 关键帧，时长 150ms", () => {
    const el = fakeElement();
    const anim = play(el, { left: 0, top: 40, width: 100, height: 20 }, { win: fakeWindow({ reduce: true }) });
    expect(anim.keyframes).toEqual([{ opacity: 0 }, { opacity: 1 }]);
    expect(anim.options.duration).toBe(150);
    expect(anim.keyframes.some((k) => "transform" in k)).toBe(false);
  });
  it("位移可忽略时不播放", () => {
    const el = fakeElement();
    expect(play(el, { left: 0, top: 0, width: 100, height: 20 }, { win: fakeWindow() })).toBeNull();
    expect(el.animate).not.toHaveBeenCalled();
  });
});

describe("flip 选定标记", () => {
  it("parseMatrix 读 2D/3D 矩阵", () => {
    expect(parseMatrix("none")).toEqual({ scaleX: 1, translateX: 0 });
    expect(parseMatrix("matrix(0.5, 0, 0, 1, 30, 0)")).toEqual({ scaleX: 0.5, translateX: 30 });
    expect(parseMatrix("matrix3d(2, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 12, 0, 0, 1)")).toEqual({ scaleX: 2, translateX: 12 });
    expect(parseMatrix("rotate(1deg)")).toBeNull();
  });
  it("currentMarker 读当前帧并取消本层动画", () => {
    const own = fakeAnimation("cont-marker");
    const el = fakeElement({ animations: [own] });
    const marker = currentMarker(el, 100, fakeWindow({ transform: "matrix(0.4, 0, 0, 1, 25, 0)" }));
    expect(marker).toEqual({ x: 25, w: 40 });
    expect(own.cancel).toHaveBeenCalled();
  });
  it("向右：中途前缘已到终点、后缘只走 15%、压扁 6%；终点不超调", () => {
    const frames = markerKeyframes({ x: 0, w: 40 }, { x: 100, w: 60 }, 100);
    expect(frames[0].transform).toBe("translateX(0px) scaleX(0.4)");
    expect(frames[1]).toMatchObject({ offset: 0.4, transform: "translateX(15px) scaleX(1.45) scaleY(0.94)" });
    expect(frames[2].transform).toBe("translateX(100px) scaleX(0.6)");
  });
  it("向左：左缘先到，右缘跟进", () => {
    const frames = markerKeyframes({ x: 100, w: 60 }, { x: 0, w: 40 }, 100);
    expect(frames[1].transform).toBe("translateX(0px) scaleX(1.42) scaleY(0.94)");
  });
  it("slideMarker 先写终态变量；无起点或 animate=false 只静态落位", () => {
    const el = fakeElement();
    expect(slideMarker(el, null, { x: 12, w: 50 }, { win: fakeWindow() })).toBeNull();
    expect(el.props).toEqual({ "--ink-x": "12px", "--ink-s": "0.5" });
    expect(slideMarker(el, { x: 0, w: 50 }, { x: 80, w: 50 }, { animate: false, win: fakeWindow() })).toBeNull();
    expect(el.animate).not.toHaveBeenCalled();
  });
  it("slideMarker 播放时长取 --cont-pill，id 为 cont-marker", () => {
    const el = fakeElement();
    const anim = slideMarker(el, { x: 0, w: 50 }, { x: 80, w: 50 }, { win: fakeWindow() });
    expect(anim.options).toMatchObject({ duration: 280, id: "cont-marker" });
    expect(el.props["--ink-x"]).toBe("80px");
  });
  it("slideMarker 在减少动态效果下直接落位", () => {
    const el = fakeElement();
    expect(slideMarker(el, { x: 0, w: 50 }, { x: 80, w: 50 }, { win: fakeWindow({ reduce: true }) })).toBeNull();
    expect(el.props["--ink-x"]).toBe("80px");
  });
  it("自定义变量名（供后续胶囊复用）", () => {
    const el = fakeElement();
    slideMarker(el, null, { x: 4, w: 100 }, { xVar: "--pill-x", sVar: "--pill-s", win: fakeWindow() });
    expect(el.props).toEqual({ "--pill-x": "4px", "--pill-s": "1" });
  });
});
