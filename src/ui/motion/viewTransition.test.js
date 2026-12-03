import { describe, expect, it, vi } from "vitest";
import { canUseViewTransition, isViewTransitionBusy, withViewTransition } from "./viewTransition.js";

const win = (reduce = false) => ({ matchMedia: () => ({ matches: reduce }) });

describe("viewTransition 契约", () => {
  it("无能力时直接提交（降级直切）", async () => {
    const commit = vi.fn();
    await expect(withViewTransition(commit, { doc: {}, win: win() })).resolves.toBe(false);
    expect(commit).toHaveBeenCalledTimes(1);
  });
  it("减少动态效果时直接提交", async () => {
    const commit = vi.fn();
    const doc = { startViewTransition: vi.fn() };
    await withViewTransition(commit, { doc, win: win(true) });
    expect(doc.startViewTransition).not.toHaveBeenCalled();
    expect(commit).toHaveBeenCalledTimes(1);
  });
  it("flushSync 只在 startViewTransition 回调内调用；进行中再次调用降级直切", async () => {
    let release;
    const finished = new Promise((r) => { release = r; });
    const doc = { startViewTransition: vi.fn((cb) => { cb(); return { finished }; }) };
    const flush = vi.fn((fn) => fn());
    const first = vi.fn();
    const pending = withViewTransition(first, { doc, flush, win: win() });
    expect(flush).toHaveBeenCalledWith(first);
    expect(isViewTransitionBusy()).toBe(true);
    expect(canUseViewTransition(doc, win())).toBe(false);
    const second = vi.fn();
    await withViewTransition(second, { doc, win: win() });
    expect(second).toHaveBeenCalledTimes(1);
    expect(doc.startViewTransition).toHaveBeenCalledTimes(1);
    release();
    await expect(pending).resolves.toBe(true);
    expect(isViewTransitionBusy()).toBe(false);
  });
  it("startViewTransition 抛错时解锁并直接提交", async () => {
    const commit = vi.fn();
    const doc = { startViewTransition: () => { throw new Error("boom"); } };
    await expect(withViewTransition(commit, { doc, win: win() })).resolves.toBe(false);
    expect(commit).toHaveBeenCalledTimes(1);
    expect(isViewTransitionBusy()).toBe(false);
  });
});
