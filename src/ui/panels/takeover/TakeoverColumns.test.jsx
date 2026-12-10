// 通用三栏接管槽（QZ-1.1）：没人接管原样透传；按表的先后取第一个；中栏顶条只认带顶条的模式。
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TakeoverCenterBar, TakeoverLeft, TakeoverRight, pickTakeover } from "./TakeoverColumns.jsx";
import { TAKEOVER_MODES } from "./takeoverModes.js";

const mode = (id, on, { bar = false } = {}) => ({
  id,
  useActive: () => on,
  Left: ({ ctx, children }) => createElement("div", { "data-left": id }, ctx?.tag || "", children),
  Right: ({ children }) => createElement("div", { "data-right": id }, children),
  ...(bar ? { CenterBar: () => createElement("div", { "data-bar": id }) } : {}),
});
const child = createElement("span", null, "原栏");

describe("pickTakeover", () => {
  it("取第一个在接管的；中栏顶条跳过不带顶条的", () => {
    const modes = [mode("dungeon", true), mode("kitchen", true, { bar: true })];
    expect(pickTakeover(modes, [true, true], "Left").id).toBe("dungeon");
    expect(pickTakeover(modes, [true, true], "CenterBar").id).toBe("kitchen");
    expect(pickTakeover(modes, [false, false], "Left")).toBe(null);
  });
});

describe("三个位置", () => {
  it("没人接管：左右栏原样透传，中栏没有顶条", () => {
    const modes = [mode("dungeon", false), mode("kitchen", false, { bar: true })];
    expect(renderToStaticMarkup(createElement(TakeoverLeft, { modes }, child))).toBe("<span>原栏</span>");
    expect(renderToStaticMarkup(createElement(TakeoverRight, { modes }, child))).toBe("<span>原栏</span>");
    expect(renderToStaticMarkup(createElement(TakeoverCenterBar, { modes }))).toBe("");
  });

  it("副本与驻灶同时在：左右栏归副本，顶条照样是驻灶的；ctx 原样交给模式", () => {
    const modes = [mode("dungeon", true), mode("kitchen", true, { bar: true })];
    const left = renderToStaticMarkup(createElement(TakeoverLeft, { modes, ctx: { tag: "甲" } }, child));
    expect(left).toContain("data-left=\"dungeon\"");
    expect(left).toContain("甲");
    expect(renderToStaticMarkup(createElement(TakeoverRight, { modes }, child))).toContain("data-right=\"dungeon\"");
    expect(renderToStaticMarkup(createElement(TakeoverCenterBar, { modes }))).toContain("data-bar=\"kitchen\"");
  });
});

describe("登记表", () => {
  it("副本在前、驻灶在后，形状齐全", () => {
    expect(TAKEOVER_MODES.map((m) => m.id)).toEqual(["dungeon", "kitchen"]);
    for (const m of TAKEOVER_MODES) {
      expect(typeof m.useActive).toBe("function");
      expect(typeof m.Left).toBe("function");
      expect(typeof m.Right).toBe("function");
    }
    expect(typeof TAKEOVER_MODES[1].CenterBar).toBe("function");
  });
});
