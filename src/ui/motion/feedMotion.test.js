import { describe, expect, it } from "vitest";
import { MAX_SIBLING_FLIP, isRestored, isStreamingNow, markRestored, pickSiblingsAfter } from "./feedMotion.js";

describe("feedMotion.isStreamingNow", () => {
  it("加载中或尾条在流式中即为真", () => {
    expect(isStreamingNow([], true)).toBe(true);
    expect(isStreamingNow([{}, { streaming: true }], false)).toBe(true);
    expect(isStreamingNow([{ streaming: true }, {}], false)).toBe(false);
    expect(isStreamingNow(undefined, false)).toBe(false);
  });
});

describe("feedMotion.markRestored", () => {
  it("只登记未挂载、非流式、未登记过的条目对象", () => {
    const restored = new WeakSet();
    const a = { text: "a" };
    const b = { text: "b", streaming: true };
    const c = { text: "c" };
    const mounted = new Set([c]);
    expect(markRestored([a, b, c, null, "x"], mounted, restored)).toBe(1);
    expect(isRestored(a, restored)).toBe(true);
    expect(isRestored(b, restored)).toBe(false);
    expect(isRestored(c, restored)).toBe(false);
    expect(markRestored([a], new Set(), restored)).toBe(0);
  });
  it("mounted 缺省时也能工作", () => {
    const restored = new WeakSet();
    const a = {};
    expect(markRestored([a], undefined, restored)).toBe(1);
  });
});

describe("feedMotion.pickSiblingsAfter", () => {
  const rect = (top, height = 50) => ({ top, height, left: 0, width: 100 });
  const view = { top: 0, height: 300, left: 0, width: 100 };
  it("只取被点组之后、与可视区相交的兄弟", () => {
    const groups = [
      { key: "a", rect: rect(-200) },
      { key: "b", rect: rect(0) },
      { key: "c", rect: rect(60) },
      { key: "d", rect: rect(120) },
      { key: "e", rect: rect(400) },
    ];
    expect(pickSiblingsAfter(groups, "b", view)).toEqual(["c", "d"]);
  });
  it("跳过可视区上方的兄弟", () => {
    const groups = [{ key: "a", rect: rect(-500) }, { key: "b", rect: rect(-200) }, { key: "c", rect: rect(10) }];
    expect(pickSiblingsAfter(groups, "a", view)).toEqual(["c"]);
  });
  it("最多取 12 个；找不到被点组返回空", () => {
    const groups = Array.from({ length: 30 }, (_, i) => ({ key: `g${i}`, rect: rect(i * 5, 5) }));
    expect(pickSiblingsAfter(groups, "g0", view)).toHaveLength(MAX_SIBLING_FLIP);
    expect(pickSiblingsAfter(groups, "nope", view)).toEqual([]);
    expect(pickSiblingsAfter(groups, "g0", null)).toEqual([]);
  });
});
