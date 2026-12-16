import { describe, expect, it } from "vitest";
import { withAI } from "./withAI.js";
import { createMockAi } from "./ai.js";
import { buildWorldPrepInput } from "../../domain/rules/prompt/calls/prepCalls.js";

const ctx = { prep: buildWorldPrepInput({ room: { name: "广汉", npcs: [] }, char: { name: "你" } }) };
const okText = JSON.stringify({ npcPlans: [], tavernRumors: [], prepItems: [] });
const mainCfg = { provider: "custom", apiType: "openai", endpoint: "https://relay.example/v1/chat/completions", apiKey: "k", model: "pg-gemini-3.8-flash", perTurnOnly: false };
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

  it("玩家改回主钥匙并指定型号：走主渠道、换成指定型号", async () => {
    const { seen } = await run({ ...withSmall, callRouting: { prep: { key: "main", model: "pg-gemini-3.5-flash-lite" } } });
    expect(seen.cfg.smallChannelApplied).toBeUndefined();
    expect(seen.cfg.model).toBe("pg-gemini-3.5-flash-lite");
    expect(seen.cfg.endpoint).toBe(mainCfg.endpoint);
  });

  it("走自添钥匙：换成那把钥匙的服务商、密钥与型号", async () => {
    const cfg = { ...mainCfg, keyring: [{ id: "k1", name: "DS", provider: "deepseek", apiType: "openai", endpoint: "", apiKey: "d", model: "deepseek-chat" }], callRouting: { prep: { key: "k1" } } };
    const { seen } = await run(cfg);
    expect(seen.cfg).toMatchObject({ provider: "deepseek", apiKey: "d", model: "deepseek-chat", keyId: "k1" });
  });

  it("主选抛错时改用兜底请一次；兜底也失败就照常报错", async () => {
    const cfg = { ...mainCfg, keyring: [{ id: "k1", name: "DS", provider: "deepseek", apiType: "openai", endpoint: "", apiKey: "d", model: "deepseek-chat" }],
      callRouting: { prep: { key: "main", fallback: { key: "k1", model: "" } } } };
    const seen = [];
    const flaky = { chat: async (_m, opts) => { seen.push(opts.cfg); if (seen.length === 1) throw new Error("HTTP 429 quota"); return { text: okText }; } };
    const res = await withAI("world.prep", ctx, { ai: flaky, apiCfg: cfg, throwOnError: false });
    expect(res.ok).toBe(true);
    expect(seen.map((c) => c.model)).toEqual(["pg-gemini-3.8-flash", "deepseek-chat"]);
    const dead = { chat: async () => { throw new Error("HTTP 500"); } };
    const bad = await withAI("world.prep", ctx, { ai: dead, apiCfg: cfg, throwOnError: false });
    expect(bad.ok).toBe(false);
  });

  it("没设兜底不重请；流式已经吐出字的不换兜底", async () => {
    let calls = 0;
    const dead = { chat: async () => { calls += 1; throw new Error("HTTP 500"); } };
    await withAI("world.prep", ctx, { ai: dead, apiCfg: mainCfg, throwOnError: false });
    expect(calls).toBe(1);
    calls = 0;
    const cfg = { ...mainCfg, callRouting: { prep: { key: "main", fallback: { key: "main", model: "pg-gemini-3.5-flash-lite" } } } };
    const halfway = { chat: async (_m, opts) => { calls += 1; opts.onChunk?.("半截"); throw new Error("stream cut"); } };
    await withAI("world.prep", ctx, { ai: halfway, apiCfg: cfg, throwOnError: false, onChunk: () => {} });
    expect(calls).toBe(1);
  });

  it("一回车一次：后台类调用不发、不抛、有离线兜底给兜底", async () => {
    let calls = 0;
    const counting = { chat: async () => { calls += 1; return { text: okText }; } };
    const pgCfg = { ...mainCfg, perTurnOnly: null };
    const res = await withAI("world.prep", ctx, { ai: counting, apiCfg: pgCfg });
    expect(res).toMatchObject({ ok: false, finishReason: "deferred" });
    expect(calls).toBe(0);
    const off = await withAI("world.prep", ctx, { ai: counting, apiCfg: { ...pgCfg, perTurnOnly: false } });
    expect(off.ok).toBe(true);
    expect(calls).toBe(1);
  });
});
