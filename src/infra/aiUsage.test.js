// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  beginAiUsage, getAiUsageSnapshot, quotaDayKey, recordAiUsage, resetAiUsageForTest, todayUsage, usageModelKey, usageTokens, weekModelTotals,
} from "./aiUsage.js";
import { observeAi } from "./observeAi.js";

afterEach(() => resetAiUsageForTest());

describe("调用用量账", () => {
  it("额度日按太平洋时间换日（北京时间约下午四点）", () => {
    expect(quotaDayKey(Date.parse("2026-12-16T07:59:00Z"))).toBe("2026-12-15");
    expect(quotaDayKey(Date.parse("2026-12-16T08:00:00Z"))).toBe("2026-12-16");
  });

  it("各家 usage 字段归一，含思考 token", () => {
    expect(usageTokens({ prompt_tokens: 900, completion_tokens: 120, completion_tokens_details: { reasoning_tokens: 40 } }))
      .toEqual({ input: 900, output: 120, reasoning: 40 });
    expect(usageTokens({ promptTokenCount: 50, candidatesTokenCount: 7, thoughtsTokenCount: 3 })).toEqual({ input: 50, output: 7, reasoning: 3 });
    expect(usageTokens({ input_tokens: 5, output_tokens: 6 })).toEqual({ input: 5, output: 6, reasoning: null });
    expect(usageTokens(undefined)).toEqual({ input: null, output: null, reasoning: null });
  });

  it("按主模型/小模型/后台/失败分项累计，今天与本次会话各一份", () => {
    const ts = Date.now();
    recordAiUsage({ label: "主叙事", channel: "main", usage: { prompt_tokens: 13000, completion_tokens: 600 }, ts });
    recordAiUsage({ label: "回合记账", channel: "small", background: true, usage: { prompt_tokens: 900, completion_tokens: 30 }, ts });
    recordAiUsage({ label: "端详预跑", channel: "main", background: true, ok: false, error: "HTTP 429", ts });
    const today = todayUsage(getAiUsageSnapshot(), ts);
    expect(today).toMatchObject({ calls: 3, main: 2, small: 1, background: 2, failed: 1, tokensIn: 13900, tokensOut: 630 });
    expect(getAiUsageSnapshot().session.calls).toBe(3);
    expect(getAiUsageSnapshot().recent[0]).toMatchObject({ label: "端详预跑", ok: false, error: "HTTP 429" });
  });

  it("按日汇总存本地，刷新后今天的累计还在；只留最近 7 天", async () => {
    const day = 86400000;
    const base = Date.parse("2026-12-16T12:00:00Z");
    for (let i = 0; i < 9; i += 1) recordAiUsage({ label: "x", channel: "main", ts: base - i * day });
    vi.resetModules();
    const fresh = await import("./aiUsage.js");
    const days = fresh.getAiUsageSnapshot().days;
    expect(Object.keys(days)).toHaveLength(7);
    expect(fresh.todayUsage(fresh.getAiUsageSnapshot(), base).calls).toBe(1);
    expect(fresh.getAiUsageSnapshot().session.calls).toBe(0);
  });

  it("按型号归账：同一 Gemini 型号挂不同渠道前缀算同一个；按调用类别计数；近 7 日累计", () => {
    const ts = Date.now();
    expect(usageModelKey("假流式-pg-gemini-3.8-flash")).toBe("gemini-3.8-flash");
    recordAiUsage({ label: "主叙事", type: "main", channel: "main", model: "pg-gemini-3.8-flash", usage: { prompt_tokens: 100, completion_tokens: 10 }, ts });
    recordAiUsage({ label: "主叙事", type: "main", channel: "main", model: "假流式-pg-gemini-3.8-flash", ok: false, ts });
    recordAiUsage({ label: "回合记账", type: "ledger", channel: "small", model: "glm-4-flash", ts });
    const today = todayUsage(getAiUsageSnapshot(), ts);
    expect(today.models["gemini-3.8-flash"]).toMatchObject({ calls: 2, failed: 1, tokensIn: 100, tokensOut: 10 });
    expect(today.models["glm-4-flash"].calls).toBe(1);
    expect(today.types).toEqual({ main: 2, ledger: 1 });
    expect(weekModelTotals()["gemini-3.8-flash"].calls).toBe(2);
  });

  it("进行中计数：开始加一，结束减一，重复结束不多减", () => {
    const end = beginAiUsage();
    expect(getAiUsageSnapshot().inflight).toBe(1);
    end();
    end();
    expect(getAiUsageSnapshot().inflight).toBe(0);
  });
});

describe("每次模型请求都记一笔", () => {
  it("小模型渠道、没挂在玩家回合上的记成后台；带 token 与耗时", async () => {
    await observeAi([], { cfg: { apiType: "openai", smallChannelApplied: true, model: "glm-4-flash" }, callLabel: "回合记账" },
      async () => ({ text: "{}", usage: { prompt_tokens: 800, completion_tokens: 20 } }));
    const row = getAiUsageSnapshot().recent[0];
    expect(row).toMatchObject({ label: "回合记账", channel: "small", background: true, ok: true, tokensIn: 800, tokensOut: 20 });
    expect(Number.isFinite(row.ms)).toBe(true);
    expect(getAiUsageSnapshot().inflight).toBe(0);
  });

  it("请求失败也记一笔（按次计额度的渠道照样扣次数）", async () => {
    await expect(observeAi([], { cfg: { apiType: "openai", model: "pg-gemini-3.8-flash" }, modelOptions: { callLabel: "端详预跑" } },
      async () => { throw new Error("HTTP 429 Too Many Requests"); })).rejects.toThrow();
    expect(getAiUsageSnapshot().recent[0]).toMatchObject({ label: "端详预跑", channel: "main", ok: false });
    expect(getAiUsageSnapshot().inflight).toBe(0);
  });

  it("不带对话配置的请求（记忆向量等）记成「其他」，不算进主模型", async () => {
    await observeAi([], { model: "bge-m3", callLabel: "记忆向量" }, async () => ({ vector: [] }));
    expect(getAiUsageSnapshot().recent[0].channel).toBe("other");
    expect(todayUsage().main).toBe(0);
  });
});
