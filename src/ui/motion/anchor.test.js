import { beforeEach, describe, expect, it, vi } from "vitest";
import { anchorFromEvent, consumeAnchor, installAnchorTracking, recordAnchor, resetAnchorForTest } from "./anchor.js";

const rectEl = (rect) => ({ getBoundingClientRect: () => rect, closest: () => null });

beforeEach(() => resetAnchorForTest());

describe("anchor", () => {
  it("取最近的可触发祖先矩形", () => {
    const button = rectEl({ left: 1, top: 2, width: 3, height: 4 });
    const inner = { closest: () => button };
    expect(anchorFromEvent({ target: inner }, 5)).toEqual({ left: 1, top: 2, width: 3, height: 4, at: 5 });
  });
  it("没有 target 时返回 null", () => {
    expect(anchorFromEvent({}, 0)).toBeNull();
  });
  it("锚点只能消费一次，且过期作废", () => {
    recordAnchor({ target: rectEl({ left: 0, top: 0, width: 1, height: 1 }) }, 1000);
    expect(consumeAnchor(600, 1200)).not.toBeNull();
    expect(consumeAnchor(600, 1200)).toBeNull();
    recordAnchor({ target: rectEl({ left: 0, top: 0, width: 1, height: 1 }) }, 1000);
    expect(consumeAnchor(600, 1700)).toBeNull();
  });
  it("在捕获阶段挂监听，且同一目标只挂一次", () => {
    const target = { addEventListener: vi.fn(), removeEventListener: vi.fn() };
    const off = installAnchorTracking(target);
    installAnchorTracking(target);
    expect(target.addEventListener).toHaveBeenCalledTimes(2);
    expect(target.addEventListener.mock.calls.every((c) => c[2] === true)).toBe(true);
    off();
    expect(target.removeEventListener).toHaveBeenCalledTimes(2);
  });
});
