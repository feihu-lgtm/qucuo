// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { getCachedInspect, setCachedInspect, clearInspectCache, __resetInspectMemoryForTest } from "./inspectCache.js";

afterEach(() => { vi.restoreAllMocks(); clearInspectCache(); __resetInspectMemoryForTest(); });

describe("端详缓存", () => {
  it("localStorage 配额满写不进时，本局仍能命中（存档实录：一块碎石被后台端详 22 次）", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new DOMException("QuotaExceededError"); });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const item = { name: "里程碑碎石", quality: "白" };
    setCachedInspect("item", "里程碑碎石", null, item, "看官且瞧这方顽石");
    expect(getCachedInspect("item", "里程碑碎石", null, item)?.text).toBe("看官且瞧这方顽石");
  });

  it("能写进时刷新后仍从持久层读回", () => {
    setCachedInspect("skill", "青鸢回风", "橙品·初窥", null, "青鸢穿云");
    __resetInspectMemoryForTest();
    expect(getCachedInspect("skill", "青鸢回风", "橙品·初窥", null)?.text).toBe("青鸢穿云");
  });

  it("清空同时清内存", () => {
    setCachedInspect("skill", "野球拳", "绿品·入门", null, "x");
    clearInspectCache();
    expect(getCachedInspect("skill", "野球拳", "绿品·入门", null)).toBe(null);
  });
});
