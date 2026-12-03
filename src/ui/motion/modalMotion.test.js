import { describe, expect, it } from "vitest";
import { EXIT_FACTOR, anchorOrigin, exitDuration, exitKeyframes, exitOptions, isFinePointer, shouldAnchor } from "./modalMotion.js";

const win = ({ fine = true, reduce = false } = {}) => ({
  matchMedia: (q) => ({ matches: q === "(pointer: fine)" ? fine : q === "(prefers-reduced-motion: reduce)" ? reduce : false }),
  document: { documentElement: {} },
  getComputedStyle: () => ({ getPropertyValue: () => "" }),
});

describe("modalMotion 准入", () => {
  it("只对 soft 且精确指针生效", () => {
    expect(shouldAnchor({ backdrop: "soft", win: win() })).toBe(true);
    expect(shouldAnchor({ backdrop: "ink", win: win() })).toBe(false);
    expect(shouldAnchor({ backdrop: "soft", win: win({ fine: false }) })).toBe(false);
    expect(shouldAnchor({})).toBe(false);
  });
  it("matchMedia 抛错视为非精确指针", () => {
    expect(isFinePointer({ matchMedia: () => { throw new Error("x"); } })).toBe(false);
    expect(isFinePointer(undefined)).toBe(false);
  });
});

describe("modalMotion.anchorOrigin", () => {
  it("取触发元素中心相对面板左上角", () => {
    expect(anchorOrigin({ left: 100, top: 200, width: 40, height: 20 }, { left: 50, top: 150 })).toEqual({ x: 70, y: 60 });
  });
  it("缺锚点返回 null（回落到默认浮起）", () => {
    expect(anchorOrigin(null, { left: 0, top: 0 })).toBeNull();
  });
});

describe("modalMotion 收回", () => {
  it("时长为菜单档的 0.75，曲线为连续性曲线并保持末帧", () => {
    expect(exitDuration({ win: win() })).toBe(Math.round(280 * EXIT_FACTOR));
    expect(exitOptions({ win: win() })).toMatchObject({ fill: "forwards", id: "cont-modal-exit", easing: "cubic-bezier(0.32, 0.72, 0, 1)" });
  });
  it("缩回到 0.92 且不透明度在 60% 归零", () => {
    const frames = exitKeyframes({ win: win() });
    expect(frames.at(-1)).toMatchObject({ transform: "scale(0.92)", opacity: 0 });
    expect(frames.find((f) => f.offset === 0.6)).toMatchObject({ opacity: 0 });
  });
  it("减少动态效果：150ms 纯淡出，无 transform", () => {
    const w = win({ reduce: true });
    expect(exitDuration({ win: w })).toBe(150);
    expect(exitKeyframes({ win: w })).toEqual([{ opacity: 1 }, { opacity: 0 }]);
    expect(exitOptions({ win: w }).easing).toBe("linear");
  });
});
