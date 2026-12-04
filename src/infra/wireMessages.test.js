// WIRE-1：上线消息整形——只留 role/content + 折叠尾部 assistant（Claude 4.6+ 拒收 prefill）。
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildAnthropicRequest, buildGeminiRequest, callModel, needsPrefillFold, toWireMessages } from "./apiTransport.js";
import { API_TYPES } from "./providers.js";

const block = (role, content, key) => ({ role, content, tavernBlock: key, tavernLabel: `L-${key}` });
const turn = [
  block("user", "[前情提要]\n[玩家] 上一句\n\n[近期前情]\n[引擎] 近事", "chatHistory"),
  block("user", "规矩与状态", "inChat"),
  block("user", "处理最新命令，直接输出叙事正文。", "latestUser"),
  block("assistant", "直接输出叙事散文正文；写完正文换行输出 ---SEAL---\n回溯玩家输入「四下打量」，直接续写正文：", "phi"),
];

describe("toWireMessages", () => {
  it("剥掉 tavernBlock/tavernLabel，只留 role/content", () => {
    const out = toWireMessages(turn);
    for (const m of out) expect(Object.keys(m).sort()).toEqual(["content", "role"]);
    expect(out.at(-1).role).toBe("assistant"); // 不折叠时形状不变
  });

  it("折叠尾部 assistant 并进最后一条 user，消息条数减一、原文一字不丢", () => {
    const out = toWireMessages(turn, { foldTrailingAssistant: true });
    expect(out).toHaveLength(3);
    expect(out.at(-1).role).toBe("user");
    expect(out.at(-1).content.startsWith("处理最新命令")).toBe(true);
    expect(out.at(-1).content).toContain("回溯玩家输入「四下打量」");
    expect(out[0].content).toBe(turn[0].content); // 历史前缀字节不变——缓存断点不受影响
  });

  it("尾部没有 user 可并时另起一条 user；空 assistant 直接丢弃", () => {
    expect(toWireMessages([{ role: "assistant", content: "x" }], { foldTrailingAssistant: true }))
      .toEqual([{ role: "user", content: "x" }]);
    expect(toWireMessages([{ role: "user", content: "a" }, { role: "assistant", content: "  " }], { foldTrailingAssistant: true }))
      .toEqual([{ role: "user", content: "a" }]);
  });

  it("中间的 assistant 历史轮不动", () => {
    const msgs = [{ role: "user", content: "a" }, { role: "assistant", content: "b" }, { role: "user", content: "c" }];
    expect(toWireMessages(msgs, { foldTrailingAssistant: true })).toEqual(msgs);
  });
});

describe("needsPrefillFold", () => {
  it("Anthropic 直连恒折叠；OpenAI 兼容网关按模型名识别 Claude", () => {
    expect(needsPrefillFold(API_TYPES.ANTHROPIC, "anything")).toBe(true);
    expect(needsPrefillFold(API_TYPES.OPENAI, "anthropic/claude-sonnet-5-5")).toBe(true);
    expect(needsPrefillFold(API_TYPES.OPENAI, "deepseek-chat")).toBe(false);
  });
});

describe("buildAnthropicRequest 不再以 assistant 收尾", () => {
  it("主回合四段消息 → 末条为 user，[前情提要] 缓存断点仍在首条", () => {
    const { body } = buildAnthropicRequest(
      { provider: "anthropic", model: "claude-sonnet-5-5", apiKey: "k", maxTokens: 2048, temperature: 0.8 },
      [{ role: "system", content: "SYS", tavernBlock: "main", tavernLabel: "Main Prompt" }],
      turn,
    );
    expect(body.messages.at(-1).role).toBe("user");
    expect(JSON.stringify(body.messages)).not.toContain("tavernBlock");
    expect(Array.isArray(body.messages[0].content)).toBe(true);
    expect(body.messages[0].content[0].cache_control).toEqual({ type: "ephemeral" });
  });
});

describe("WIRE-1B Gemini 尾消息折叠与 thought 块过滤", () => {
  afterEach(() => vi.unstubAllGlobals());
  const geminiCfg = { provider: "gemini", apiType: API_TYPES.GEMINI, apiKey: "k", maxTokens: 1024, temperature: 0.8 };

  it("needsPrefillFold：Gemini 原生恒折叠；兼容中转按模型名含 claude/gemini 折叠；deepseek 不动", () => {
    expect(needsPrefillFold(API_TYPES.GEMINI, "anything")).toBe(true);
    for (const m of ["google/gemini-3.8-flash", "gemini-2.5-pro", "opencode-go/gemini-4-carbon"]) expect(needsPrefillFold(API_TYPES.OPENAI, m)).toBe(true);
    expect(needsPrefillFold(API_TYPES.OPENAI, "deepseek-chat")).toBe(false);
  });

  it("buildGeminiRequest 不再以 role:model 收尾，PHI 并进最后一条 user，元数据不上线", () => {
    for (const model of ["gemini-2.5-flash", "gemini-3-flash-preview", "gemini-3.8-flash", "gemini-4-carbon"]) {
      const { body } = buildGeminiRequest({ ...geminiCfg, model }, "系统", turn, {}, false);
      expect(body.contents.at(-1).role).toBe("user");
      expect(body.contents).toHaveLength(3);
      expect(body.contents.at(-1).parts[0].text).toContain("回溯玩家输入「四下打量」");
      expect(JSON.stringify(body.contents)).not.toContain("tavern");
    }
  });

  it("非流式 Gemini 收包过滤 thought 分片，思考总结不混进正文", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({
      candidates: [{ content: { parts: [{ text: "先想想……", thought: true }, { text: "雪山派" }, { text: "到了。" }] }, finishReason: "STOP" }],
    })));
    const res = await callModel({ ...geminiCfg, model: "gemini-3.8-flash" }, "系统", [{ role: "user", content: "走" }]);
    expect(res.text).toBe("雪山派到了。");
  });
});
