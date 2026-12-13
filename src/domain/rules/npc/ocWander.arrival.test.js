import { describe, expect, it } from "vitest";
import { wanderArrivalLine } from "./ocWander.js";

describe("游走冒险者到场事实行", () => {
  it("老家就在此地的写回到，不写外乡远路而来", () => {
    expect(wanderArrivalLine("鱼丽", "鱼定村")).toBe("鱼丽回到了鱼定村。");
    expect(wanderArrivalLine("鱼丽", "天都镇")).toBe("鱼丽打外乡远路而来，在此地落脚。");
    expect(wanderArrivalLine("查无此人", "鱼定村")).toBe("查无此人打外乡远路而来，在此地落脚。");
  });
});
