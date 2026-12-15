// @vitest-environment jsdom
// 起灶统一 W3-5：厨房处理器总装改为 import.meta.glob 自动发现——发现名单、确定顺序、导出约定与合并结果。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { readdirSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { KITCHEN_LINE_HOOKS, collectKitchenLineHooks, lineHookOf, useKitchenLineHandlers } from "./useKitchenLineHandlers.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("../../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});

describe("自动发现", () => {
  it("同目录全部 use*LineHandlers.js 按路径排序发现，不含总装自身与测试", () => {
    expect(KITCHEN_LINE_HOOKS.map((h) => h.name)).toEqual([
      "useAlmanacLineHandlers",
      "useCampCookingLineHandlers",
      "useChefDuelLineHandlers",
      "useCookLineHandlers",
      "useErrandLineHandlers",
      "useFestivalServeLineHandlers",
      "useKitchenEntryLineHandlers",
      "useLaosunTutorialLineHandlers",
      "useServeLineHandlers",
      "useShareKitchenLineHandlers",
      "useSnackLineHandlers",
      "useWorkshopLineHandlers",
    ]);
    expect(Object.isFrozen(KITCHEN_LINE_HOOKS)).toBe(true);
    expect(KITCHEN_LINE_HOOKS.every((h) => typeof h.call === "function")).toBe(true);
  });

  it("命名守卫：本目录的处理器 hook 文件一律叫 use*LineHandlers.js，否则会被自动发现漏掉", () => {
    const strays = readdirSync("src/app/hooks/kitchen")
      .filter((f) => /^use\w*\.jsx?$/.test(f) && !/\.test\./.test(f))
      .filter((f) => !/^use\w+LineHandlers\.js$/.test(f));
    expect(strays).toEqual([]);
  });

  it("导出约定：同名导出优先，其次默认导出，都没有就报错", () => {
    const named = () => ({});
    const dflt = () => ({});
    expect(lineHookOf("./useFooLineHandlers.js", { useFooLineHandlers: named, default: dflt })).toBe(named);
    expect(lineHookOf("./useFooLineHandlers.js", { default: dflt })).toBe(dflt);
    expect(() => lineHookOf("./useFooLineHandlers.js", { useBar: named })).toThrow("useFooLineHandlers");
  });

  it("纯排序：路径乱序进来也按字典序出去，总装自身被剔除", () => {
    const mk = (n) => ({ [n]: () => ({}) });
    const list = collectKitchenLineHooks({
      "./useZedLineHandlers.js": mk("useZedLineHandlers"),
      "./useKitchenLineHandlers.js": mk("useKitchenLineHandlers"),
      "./useAbcLineHandlers.js": mk("useAbcLineHandlers"),
    });
    expect(list.map((h) => h.name)).toEqual(["useAbcLineHandlers", "useZedLineHandlers"]);
  });
});

describe("合并", () => {
  it("透传 buildingHandlers，合并出各线处理器（含老孙教学线），重渲染引用稳定", () => {
    const building = { handleKitchenEnter: () => {}, handleFoodNetwork: () => {} };
    const seen = [];
    function Probe({ b }) { seen.push(useKitchenLineHandlers(b)); return null; }
    const host = document.createElement("div");
    const root = createRoot(host);
    act(() => root.render(React.createElement(Probe, { b: building })));
    act(() => root.render(React.createElement(Probe, { b: building })));
    const merged = seen[seen.length - 1];
    for (const key of ["handleKitchenEnter", "handleCookFire", "handleServeDishes", "handleSnackPrepare", "handleWorkshopStart",
      "handleAlmanacClose", "handleChefDuelServe", "handleLaosunTutorialAccept", "handleLaosunTutorialSkip"]) {
      expect(typeof merged[key]).toBe("function");
    }
    expect(seen[seen.length - 1]).toBe(seen[seen.length - 2]);
    act(() => root.unmount());
  });
});
