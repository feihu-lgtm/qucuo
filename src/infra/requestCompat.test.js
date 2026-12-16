import { afterEach, describe, expect, it, vi } from "vitest";
import { callModel, defaultConfig } from "./apiConfig.js";
import { resetStrictRelayMemory } from "./apiTransport.js";
import { geminiMinThinkingLevel, hasGeminiEffortSuffix, isGeminiLevelThinkingModel, normalizeGeminiModelId } from "./providers.js";

afterEach(() => {
  vi.unstubAllGlobals();
  resetStrictRelayMemory();
});

const okBody = { choices: [{ message: { content: "ok" }, finish_reason: "stop" }] };
const cfgFor = (model, extra = {}) => ({
  ...defaultConfig(), provider: "custom", apiType: "openai", endpoint: "https://relay.example/v1/chat/completions",
  apiKey: "k", model, streamEnabled: false, thinkingMode: "off", ...extra,
});
const user = [{ role: "user", content: "hello" }];

function stubFetch(responses) {
  const bodies = [];
  vi.stubGlobal("fetch", vi.fn(async (_url, options) => {
    bodies.push(JSON.parse(options.body));
    const next = responses.length > 1 ? responses.shift() : responses[0];
    return new Response(next.text ?? JSON.stringify(okBody), { status: next.status ?? 200, headers: { "Content-Type": "application/json" } });
  }));
  return bodies;
}

describe("渠道前缀不挡 Gemini 识别", () => {
  it("pg-、a-、假流式-、抗截断- 等前缀都取出 gemini 核心段", () => {
    expect(normalizeGeminiModelId("pg-gemini-3.8-flash")).toBe("gemini-3.8-flash");
    expect(normalizeGeminiModelId("假流式-pg-gemini-4-neon")).toBe("gemini-4-neon");
    expect(normalizeGeminiModelId("抗截断-a-gemini-3.8-flash")).toBe("gemini-3.8-flash");
    expect(normalizeGeminiModelId("google/gemini-2.5-flash")).toBe("gemini-2.5-flash");
    expect(normalizeGeminiModelId("deepseek-chat")).toBe("deepseek-chat");
    expect(isGeminiLevelThinkingModel("假流式-pg-gemini-4-hydrogen")).toBe(true);
    expect(geminiMinThinkingLevel("pg-gemini-3.6-flash")).toBe("minimal");
    expect(geminiMinThinkingLevel("pg-gemini-3.8-flash")).toBe("low");
  });

  it("关思考时对 pg-gemini-3.8-flash 发最低安全档 low，不再什么都不发", async () => {
    const bodies = stubFetch([{}]);
    await callModel(cfgFor("pg-gemini-3.8-flash"), "system", user);
    expect(bodies[0].reasoning_effort).toBe("low");
  });

  it("型号名自带档位后缀时不另发思考档", async () => {
    expect(hasGeminiEffortSuffix("pg-gemini-4-neon-high")).toBe(true);
    expect(hasGeminiEffortSuffix("pg-gemini-3.5-flash-lite")).toBe(false);
    const bodies = stubFetch([{}]);
    await callModel(cfgFor("pg-gemini-4-neon-high", { thinkingMode: "medium" }), "system", user);
    expect(bodies[0]).not.toHaveProperty("reasoning_effort");
  });
});

describe("自定义渠道附加参数被拒时自愈", () => {
  it("400 invalid argument：去掉附加字段重发一次，之后同地址不再带", async () => {
    const bodies = stubFetch([
      { status: 400, text: JSON.stringify({ error: { message: "Request contains an invalid argument." } }) },
      {},
    ]);
    await callModel(cfgFor("pg-gemini-3.8-flash"), "system", user);
    expect(bodies).toHaveLength(2);
    expect(bodies[0].reasoning_effort).toBe("low");
    expect(bodies[1]).not.toHaveProperty("reasoning_effort");
    await callModel(cfgFor("pg-gemini-3.8-flash"), "system", user);
    expect(bodies[2]).not.toHaveProperty("reasoning_effort");
  });

  it("别的 400 不重发", async () => {
    const bodies = stubFetch([{ status: 400, text: JSON.stringify({ error: { message: "Requests ending with a model turn are not supported." } }) }]);
    await expect(callModel(cfgFor("pg-gemini-3.8-flash"), "system", user)).rejects.toThrow();
    expect(bodies).toHaveLength(1);
  });

  it("内置服务商不受影响", async () => {
    const bodies = stubFetch([{ status: 400, text: JSON.stringify({ error: { message: "Request contains an invalid argument." } }) }]);
    await expect(callModel({ ...cfgFor("deepseek-chat"), provider: "deepseek", endpoint: "" }, "system", user)).rejects.toThrow();
    expect(bodies).toHaveLength(1);
  });
});
