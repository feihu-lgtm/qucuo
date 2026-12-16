import { describe, expect, it } from "vitest";
import { withAI } from "./withAI.js";
import { createMockAi } from "./ai.js";
import { buildWorldPrepInput } from "../../domain/rules/prompt/calls/prepCalls.js";

const ctx = { prep: buildWorldPrepInput({ room: { name: "广汉", npcs: [] }, char: { name: "你" } }) };
const okText = JSON.stringify({ npcPlans: [], tavernRumors: [], prepItems: [] });
const mainCfg = { provider: "custom", apiType: "openai", endpoint: "https://relay.example/v1/chat/completions", apiKey: "k", model: "pg-gemini-3.8-flash" };
const withSmall = { ...mainCfg, smallChannel: { provider: "zhipu", apiKey: "z", model: "glm-4-flash" } };

async function run(apiCfg) {
  let seen = null;
  const ai = createMockAi([okText], { onRequest: (_m, opts) => { seen = opts; } });
  const res = await withAI("world.prep", ctx, { ai, apiCfg, throwOnError: false });
  return { res, seen };
}

describe("withAI 按调用分派选渠道", () => {
  it("休整期备料出厂走小模型渠道，并把类别报给用量账", async () => {
    const { res, seen } = await run(withSmall);
    expect(res.ok).toBe(true);
    expect(seen.cfg.smallChannelApplied).toBe(true);
    expect(seen.cfg.model).toBe("glm-4-flash");
    expect(seen.modelOptions.callType).toBe("prep");
  });

  it("小模型渠道没配好时由主模型兼任", async () => {
    const { seen } = await run(mainCfg);
    expect(seen.cfg.smallChannelApplied).toBeUndefined();
    expect(seen.cfg.model).toBe("pg-gemini-3.8-flash");
  });

  it("玩家改回主模型并指定型号：走主渠道、换成指定型号", async () => {
    const { seen } = await run({ ...withSmall, callRouting: { prep: { channel: "main", model: "pg-gemini-3.5-flash-lite" } } });
    expect(seen.cfg.smallChannelApplied).toBeUndefined();
    expect(seen.cfg.model).toBe("pg-gemini-3.5-flash-lite");
    expect(seen.cfg.endpoint).toBe(mainCfg.endpoint);
  });
});
