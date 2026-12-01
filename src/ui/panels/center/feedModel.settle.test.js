// B17 渲染分组：连续同 settleId 行合一 settle 单元（ui 层——feedModel 住 ui/panels）。
import { describe, it, expect } from "vitest";
import { groupReplies } from "./feedModel.js";

describe("B17 groupReplies settle 单元", () => {
  it("groupReplies 连续同组行合一 settle 单元，夹缝异组行断开成两段", () => {
    const rows = [
      { t: "item", text: "a", settleId: "s1" },
      { t: "item", text: "b", settleId: "s1" },
      { t: "sys", text: "插进来的" },
      { t: "item", text: "c", settleId: "s1" },
    ];
    const units = groupReplies(rows);
    const settles = units.filter((u) => u.kind === "settle");
    expect(settles).toHaveLength(2); // 夹缝断开——结算侧已保证不夹（全量落组）
    expect(settles[0].entries).toHaveLength(2);
    expect(settles[1].entries).toHaveLength(1);
  });
});
