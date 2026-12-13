import { describe, expect, it } from "vitest";
import { DEFAULT_INTENT_BUDGETS, defaultConfig } from "./apiConfig.js";

describe("亲密篇幅与画风出厂配置", () => {
  it("INTIMATE 出厂默认 1200，intimateStyle 默认 detailed", () => {
    expect(DEFAULT_INTENT_BUDGETS.INTIMATE).toBe(1200);
    expect(defaultConfig().intentBudgets.INTIMATE).toBe(1200);
    expect(defaultConfig().intimateStyle).toBe("detailed");
  });
});
