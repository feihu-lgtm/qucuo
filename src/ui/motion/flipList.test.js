import { describe, expect, it, vi } from "vitest";
import { captureList, play, playList, withFollowing } from "./flip.js";

const win = () => ({ matchMedia: () => ({ matches: false }), document: { documentElement: {} }, getComputedStyle: () => ({ getPropertyValue: () => "" }) });

function fakeEl(rect) {
  return {
    rect,
    isConnected: true,
    getBoundingClientRect() { return this.rect; },
    getAnimations: () => [],
    animate: vi.fn((keyframes, options) => ({ keyframes, options })),
  };
}

describe("flip.play uniform", () => {
  it("等比缩放取宽度比，避免长宽比不同的图拉伸", () => {
    const el = fakeEl({ left: 0, top: 0, width: 200, height: 300 });
    const anim = play(el, { left: 0, top: 0, width: 50, height: 50 }, { win: win(), uniform: true });
    expect(anim.keyframes[0].transform).toBe("translate(0px, 0px) scale(0.25, 0.25)");
  });
});

describe("flip.captureList / playList", () => {
  it("对仍在文档中的元素逐个回放，脱离文档的跳过", () => {
    const a = fakeEl({ left: 0, top: 0, width: 10, height: 10 });
    const b = fakeEl({ left: 0, top: 0, width: 10, height: 10 });
    expect(captureList("k", [a, null, b], 1000)).toBe(2);
    a.rect = { left: 0, top: 30, width: 10, height: 10 };
    b.isConnected = false;
    const played = playList("k", { win: win() }, 600, 1100);
    expect(played).toHaveLength(1);
    expect(a.animate).toHaveBeenCalledTimes(1);
    expect(b.animate).not.toHaveBeenCalled();
  });
  it("只能回放一次，过期作废", () => {
    const a = fakeEl({ left: 0, top: 0, width: 10, height: 10 });
    captureList("once", [a], 1000);
    a.rect = { left: 0, top: 30, width: 10, height: 10 };
    expect(playList("once", { win: win() }, 600, 1100)).toHaveLength(1);
    expect(playList("once", { win: win() }, 600, 1100)).toEqual([]);
    captureList("old", [a], 1000);
    expect(playList("old", { win: win() }, 600, 5000)).toEqual([]);
  });
  it("withFollowing 收集元素与其后的兄弟", () => {
    const c = { nextElementSibling: null };
    const b = { nextElementSibling: c };
    const a = { nextElementSibling: b };
    expect(withFollowing(a)).toEqual([a, b, c]);
    expect(withFollowing(null)).toEqual([]);
  });
});
