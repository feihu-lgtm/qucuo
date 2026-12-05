import { describe, expect, it } from "vitest";
import { isQuietMove } from "./moveVerb.js";

describe("isQuietMove：不伤人的招写「运起」", () => {
  it("回气/疗伤/蓄势招位、防御类、无暇他顾算；攻击与点穴类不算", () => {
    expect(isQuietMove({ name: "伏雪憩息", slot: "回气", type: "状态" })).toBe(true);
    expect(isQuietMove({ name: "低头干饭", archetype: "回气" })).toBe(true);
    expect(isQuietMove({ name: "摸鱼装睡", type: "状态" })).toBe(true);
    expect(isQuietMove({ name: "灶台稳架", type: "防御" })).toBe(true);
    expect(isQuietMove({ name: "无暇他顾", type: "状态" })).toBe(true);
    expect(isQuietMove({ name: "漫天花雨", type: "攻击" })).toBe(false);
    expect(isQuietMove({ name: "算珠点穴", type: "状态", archetype: "封穴" })).toBe(false);
    expect(isQuietMove(null)).toBe(false);
  });
});
