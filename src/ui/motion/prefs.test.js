import { describe, expect, it } from "vitest";
import { CONT_DEFAULTS, KEYBOARD_FACTOR, durationOf, parseDuration, readToken, reducedMotion } from "./prefs.js";

function fakeWindow({ reduce = false, tokens = {} } = {}) {
  return {
    matchMedia: (query) => ({ matches: reduce && query === "(prefers-reduced-motion: reduce)" }),
    document: { documentElement: {} },
    getComputedStyle: () => ({ getPropertyValue: (name) => tokens[name] ?? "" }),
  };
}

describe("prefs.parseDuration", () => {
  it("解析 ms、s 与纯数字", () => {
    expect(parseDuration("280ms")).toBe(280);
    expect(parseDuration(" 0.3s ")).toBe(300);
    expect(parseDuration("150")).toBe(150);
    expect(parseDuration(42)).toBe(42);
  });
  it("无法解析时返回 null", () => {
    expect(parseDuration("")).toBeNull();
    expect(parseDuration("auto")).toBeNull();
    expect(parseDuration(Number.NaN)).toBeNull();
  });
});

describe("prefs.reducedMotion", () => {
  it("按 matchMedia 判定", () => {
    expect(reducedMotion(fakeWindow({ reduce: true }))).toBe(true);
    expect(reducedMotion(fakeWindow({ reduce: false }))).toBe(false);
  });
  it("没有 window 或 matchMedia 抛错时视为未开启", () => {
    expect(reducedMotion(undefined)).toBe(false);
    expect(reducedMotion({ matchMedia: () => { throw new Error("x"); } })).toBe(false);
  });
});

describe("prefs.readToken / durationOf", () => {
  it("优先读 CSS 令牌，读不到回落缺省表", () => {
    expect(readToken("--cont-menu", fakeWindow({ tokens: { "--cont-menu": " 420ms" } }))).toBe(420);
    expect(readToken("--cont-menu", fakeWindow())).toBe(CONT_DEFAULTS["--cont-menu"]);
    expect(readToken("--cont-menu", undefined)).toBe(CONT_DEFAULTS["--cont-menu"]);
  });
  it("键盘触发乘 0.6", () => {
    const win = fakeWindow({ tokens: { "--cont-pill": "280ms" } });
    expect(durationOf("--cont-pill", { win })).toBe(280);
    expect(durationOf("--cont-pill", { win, keyboard: true })).toBe(Math.round(280 * KEYBOARD_FACTOR));
  });
  it("减少动态效果时一律取 --cont-rm", () => {
    const win = fakeWindow({ reduce: true, tokens: { "--cont-pill": "280ms", "--cont-rm": "150ms" } });
    expect(durationOf("--cont-pill", { win })).toBe(150);
    expect(durationOf("--cont-full", { win, keyboard: true })).toBe(150);
  });
  it("未知令牌返回 0", () => {
    expect(durationOf("--nope", { win: fakeWindow() })).toBe(0);
  });
});
