// BATTLE-1 战报叙事温度：在全局温度上加一档，按厂商上限钳制（Anthropic 0~1）。
import { describe, expect, it } from "vitest";
import { warmTemperature } from "./storyteller.js";

describe("warmTemperature", () => {
  it("在全局温度上加 warmth，Anthropic 封顶 1，其余封顶 1.5", () => {
    expect(warmTemperature({ apiType: "anthropic", temperature: 0.7 }, 0.2)).toBeCloseTo(0.9);
    expect(warmTemperature({ apiType: "anthropic", temperature: 1 }, 0.2)).toBe(1);
    expect(warmTemperature({ apiType: "openai", temperature: 1 }, 0.2)).toBeCloseTo(1.2);
    expect(warmTemperature({ apiType: "gemini", temperature: 1.4 }, 0.2)).toBe(1.5);
    expect(warmTemperature({}, 0.2)).toBeCloseTo(1.2);
  });
});
