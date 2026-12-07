import { describe, expect, it } from "vitest";
import { droppedRows, isTailReset, placeCursor, shouldSlideCursor, tailRows } from "./dungeonMotion.js";

function fakeEl() {
  const attrs = {};
  const props = {};
  return {
    attrs,
    props,
    setAttribute: (k, v) => { attrs[k] = v; },
    removeAttribute: (k) => { delete attrs[k]; },
    style: { setProperty: (k, v) => { props[k] = v; } },
  };
}

describe("dungeonMotion.shouldSlideCursor", () => {
  const map = {};
  it("同图换格才滑", () => {
    expect(shouldSlideCursor({ map, current: "甲" }, { map, current: "乙" })).toBe(true);
  });
  it("首帧、同格、换图、缺当前格都静态落位", () => {
    expect(shouldSlideCursor(null, { map, current: "甲" })).toBe(false);
    expect(shouldSlideCursor({ map, current: "甲" }, { map, current: "甲" })).toBe(false);
    expect(shouldSlideCursor({ map, current: "甲" }, { map: {}, current: "乙" })).toBe(false);
    expect(shouldSlideCursor({ map, current: null }, { map, current: "乙" })).toBe(false);
  });
});

describe("dungeonMotion.placeCursor", () => {
  it("滑动时摘 data-static，写终点变量并点亮", () => {
    const el = fakeEl();
    el.attrs["data-static"] = "on";
    placeCursor(el, { x: 40, y: 60 }, true);
    expect(el.attrs).toEqual({ "data-on": "on" });
    expect(el.props).toEqual({ "--fx": "40px", "--fy": "60px" });
  });
  it("静态落位时挂 data-static", () => {
    const el = fakeEl();
    placeCursor(el, { x: 0, y: 20 }, false);
    expect(el.attrs["data-static"]).toBe("on");
  });
  it("缺元素或坐标时不动作", () => {
    expect(() => placeCursor(null, { x: 0, y: 0 }, true)).not.toThrow();
    const el = fakeEl();
    placeCursor(el, null, true);
    expect(el.props).toEqual({});
  });
});

describe("dungeonMotion 日志尾窗", () => {
  it("tailRows 带全量下标", () => {
    expect(tailRows(["a", "b", "c", "d", "e", "f", "g"], 5).map((r) => r.index)).toEqual([2, 3, 4, 5, 6]);
    expect(tailRows(["a"], 5)).toEqual([{ index: 0, line: "a" }]);
    expect(tailRows(undefined, 5)).toEqual([]);
  });
  it("droppedRows 找出被挤出的旧行", () => {
    const prev = tailRows(["a", "b", "c", "d", "e"], 5);
    const next = tailRows(["a", "b", "c", "d", "e", "f"], 5);
    expect(droppedRows(prev, next)).toEqual([{ index: 0, line: "a" }]);
    expect(droppedRows(null, next)).toEqual([]);
  });
  it("日志换新不算挤出", () => {
    const prev = tailRows(["a", "b", "c", "d", "e", "f"], 5);
    const next = tailRows(["x", "y"], 5);
    expect(isTailReset(prev, next)).toBe(true);
    expect(droppedRows(prev, next)).toEqual([]);
    expect(isTailReset(prev, tailRows(["a", "b", "c", "d", "e", "f", "g"], 5))).toBe(false);
    expect(isTailReset([], next)).toBe(false);
  });
});
