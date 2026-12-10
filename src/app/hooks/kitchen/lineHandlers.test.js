// 起灶统一·契约：各线处理器与 buildingHandlers 合并，重名报错。
import { describe, expect, it } from "vitest";
import { mergeKitchenLineHandlers } from "./lineHandlers.js";

describe("mergeKitchenLineHandlers", () => {
  it("没有线接入时原样交出 buildingHandlers", () => {
    const base = { handleKitchenEnter: () => 1 };
    expect(mergeKitchenLineHandlers(base)).toEqual(base);
  });

  it("各线的处理器合进来；重名直接报错", () => {
    const base = { handleKitchenEnter: () => 1 };
    const merged = mergeKitchenLineHandlers(base, { handleCookOpen: () => 2 }, { handleServeOpen: () => 3 });
    expect(Object.keys(merged)).toEqual(["handleKitchenEnter", "handleCookOpen", "handleServeOpen"]);
    expect(() => mergeKitchenLineHandlers(base, { handleKitchenEnter: () => 9 })).toThrow(/重名/);
  });
});
