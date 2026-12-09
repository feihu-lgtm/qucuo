// A2：vite:preloadError 兜底——首次触发刷新、30 秒内不重复、存储不可用不刷新只提示。
import { describe, expect, it, vi, beforeEach } from "vitest";

const load = async () => {
  vi.resetModules();
  return await import("./app/preloadErrorFallback.js");
};

const mkStorage = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), _m: m };
};

describe("vite:preloadError 兜底", () => {
  beforeEach(() => { vi.resetModules(); });

  it("首次触发：preventDefault + 存档 + 刷新", async () => {
    const { installPreloadErrorFallback } = await load();
    const storage = mkStorage();
    const reload = vi.fn();
    const save = vi.fn();
    const h = installPreloadErrorFallback({ saveSnapshot: save, storage, reload, now: () => 100000 });
    const evt = { preventDefault: vi.fn() };
    h(evt);
    expect(evt.preventDefault).toHaveBeenCalled();
    expect(save).toHaveBeenCalled();
    expect(reload).toHaveBeenCalledTimes(1);
    expect(storage.getItem("qucuo_preload_reload_at")).toBe("100000");
  });

  it("30 秒内第二次触发：不再刷新", async () => {
    const { installPreloadErrorFallback } = await load();
    const storage = mkStorage();
    const reload = vi.fn();
    let t = 100000;
    const h = installPreloadErrorFallback({ saveSnapshot: () => {}, storage, reload, now: () => t });
    const evt = { preventDefault: vi.fn() };
    h(evt);
    expect(reload).toHaveBeenCalledTimes(1);
    t += 10_000; // 10 秒后——仍在 30 秒窗内
    h(evt);
    expect(reload).toHaveBeenCalledTimes(1);
    t += 25_000; // 35 秒后——出窗再刷
    h(evt);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it("setItem 抛错（隐私模式）：不 reload 且提示", async () => {
    const { installPreloadErrorFallback } = await load();
    const reload = vi.fn();
    const appended = [];
    const fakeDoc = {
      getElementById: () => null,
      createElement: () => ({ id: "", style: {}, textContent: "" }),
      body: { appendChild: (el) => appended.push(el) },
    };
    const prevDoc = globalThis.document;
    globalThis.document = fakeDoc;
    try {
      const throwing = {
        getItem: () => null,
        setItem: () => { throw new Error("QuotaExceeded"); },
      };
      const h = installPreloadErrorFallback({ saveSnapshot: () => {}, storage: throwing, reload });
      h({ preventDefault: vi.fn() });
      expect(reload).not.toHaveBeenCalled();
      expect(appended[0]?.textContent).toContain("版本已更新，请手动刷新页面");
    } finally {
      if (prevDoc === undefined) delete globalThis.document; else globalThis.document = prevDoc;
    }
  });

  it("getItem 抛错：不 reload 且提示", async () => {
    const { installPreloadErrorFallback } = await load();
    const reload = vi.fn();
    const appended = [];
    const fakeDoc = {
      getElementById: () => null,
      createElement: () => ({ id: "", style: {}, textContent: "" }),
      body: { appendChild: (el) => appended.push(el) },
    };
    const prevDoc = globalThis.document;
    globalThis.document = fakeDoc;
    try {
      const throwing = {
        getItem: () => { throw new Error("SecurityError"); },
        setItem: () => {},
      };
      const h = installPreloadErrorFallback({ saveSnapshot: () => {}, storage: throwing, reload });
      h({ preventDefault: vi.fn() });
      expect(reload).not.toHaveBeenCalled();
      expect(appended[0]?.textContent).toContain("版本已更新，请手动刷新页面");
    } finally {
      if (prevDoc === undefined) delete globalThis.document; else globalThis.document = prevDoc;
    }
  });

  it("存储不可用：不自动刷新，提示手动刷新", async () => {
    const { installPreloadErrorFallback } = await load();
    const reload = vi.fn();
    // node 环境无 DOM——最小桩 document 验证提示路径
    const appended = [];
    const fakeDoc = {
      getElementById: () => null,
      createElement: () => ({ id: "", style: {}, textContent: "" }),
      body: { appendChild: (el) => appended.push(el) },
    };
    const prevDoc = globalThis.document;
    globalThis.document = fakeDoc;
    try {
      const h = installPreloadErrorFallback({ saveSnapshot: () => {}, storage: null, reload });
      const evt = { preventDefault: vi.fn() };
      h(evt);
      expect(reload).not.toHaveBeenCalled();
      expect(appended).toHaveLength(1);
      expect(appended[0].textContent).toContain("版本已更新，请手动刷新页面");
    } finally {
      if (prevDoc === undefined) delete globalThis.document; else globalThis.document = prevDoc;
    }
  });

  it("可选动效 chunk（首页花池动态层）失败：不刷新、不 preventDefault，交回调用方静默回退", async () => {
    const { installPreloadErrorFallback } = await load();
    const storage = mkStorage();
    const reload = vi.fn();
    const h = installPreloadErrorFallback({ saveSnapshot: () => {}, storage, reload, now: () => 100000 });
    for (const message of [
      "Failed to fetch dynamically imported module: https://x.github.io/qucuo/assets/YuanDuoduoLiveStage-Qg1-4Lt6.js",
      "error loading dynamically imported module: http://localhost:5173/src/ui/screens/YuanDuoduoLiveStage.jsx",
    ]) {
      const evt = { preventDefault: vi.fn(), payload: new TypeError(message) };
      h(evt);
      expect(evt.preventDefault).not.toHaveBeenCalled();
    }
    expect(reload).not.toHaveBeenCalled();
    expect(storage.getItem("qucuo_preload_reload_at")).toBeNull();
  });

  it("核心分块失败照旧刷新；报错同时点名核心与可选分块也按核心处理", async () => {
    const { installPreloadErrorFallback } = await load();
    const reload = vi.fn();
    const h = installPreloadErrorFallback({ saveSnapshot: () => {}, storage: mkStorage(), reload, now: () => 100000 });
    const evt = { preventDefault: vi.fn(), payload: new TypeError("Failed to fetch dynamically imported module: https://x/assets/MudRPG-abc123.js") };
    h(evt);
    expect(evt.preventDefault).toHaveBeenCalled();
    expect(reload).toHaveBeenCalledTimes(1);
    const { isOptionalChunkError } = await import("./app/preloadErrorFallback.js");
    expect(isOptionalChunkError(new Error("Unable to preload CSS for /assets/YuanDuoduoLiveStage-x.css and /assets/index-y.css"))).toBe(false);
    expect(isOptionalChunkError(new Error("Unable to preload CSS for /assets/YuanDuoduoLiveStage-x.css"))).toBe(true);
  });

  it("Safari 不带 URL 的报错：只在可选 chunk 在途时算它的", async () => {
    const { isOptionalChunkError, loadOptionalChunk } = await load();
    const safari = new TypeError("Importing a module script failed.");
    expect(isOptionalChunkError(safari)).toBe(false);
    let seen;
    await loadOptionalChunk(async () => { seen = isOptionalChunkError(safari); }).catch(() => {});
    expect(seen).toBe(true);
    expect(isOptionalChunkError(safari)).toBe(false);
    await expect(loadOptionalChunk(() => Promise.reject(safari))).rejects.toBe(safari);
    expect(isOptionalChunkError(safari)).toBe(false); // 失败后计数也归零
  });
});

