import { describe, expect, it } from "vitest";
import { withAI } from "./withAI.js";
import { createMockAi } from "./ai.js";
import { buildWorldPrepInput } from "../../domain/rules/prompt/calls/prepCalls.js";

// 存档实录：中转吞掉 schema，模型交回 rumor / thought / action，19 次备料全报缺必填键。
const ctx = { prep: buildWorldPrepInput({ room: { name: "广汉", npcs: [] }, char: { name: "你" } }) };

describe("withAI 归一钩子", () => {
  it("world.prep 的别名字段先归一再校验，不再报缺必填键", async () => {
    const text = JSON.stringify({
      npcPlans: [{ npcName: "苏酥", thought: "折腾锦缎", action: "验布" }],
      tavernRumors: [{ rumor: "歪道士当街打人" }],
      prepItems: [],
    });
    const res = await withAI("world.prep", ctx, { ai: createMockAi([text]), apiCfg: {}, throwOnError: false });
    expect(res.ok).toBe(true);
    expect(res.data.npcPlans[0]).toEqual({ npcName: "苏酥", plan: "折腾锦缎", nextAction: "验布" });
    expect(res.data.tavernRumors[0].text).toBe("歪道士当街打人");
  });

  it("真缺内容的照样失败", async () => {
    const text = JSON.stringify({ npcPlans: [], tavernRumors: [], prepItems: [{ itemName: "神兵", grade: "橙" }] });
    const res = await withAI("world.prep", ctx, { ai: createMockAi([text]), apiCfg: {}, throwOnError: false });
    expect(res.ok).toBe(false);
  });
});
