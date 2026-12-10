import { afterEach, describe, expect, it, vi } from "vitest";
import { withProxy } from "./apiTransport.js";
import { API_TYPES, callModel, callModelStream, defaultConfig, listModels } from "./apiConfig.js";
import { applySmallChannel } from "../content/smallChannel.js";
import { PROVIDERS } from "./providers.js";

const ARGON_PROXY = "https://argonmeow.online/cors-proxy/?url=";

afterEach(() => vi.unstubAllGlobals());

describe("corsProxy URL 拼接与编码", () => {
  it("withProxy 对 https://argonmeow.online/cors-proxy/?url= 正确拼接并编码目标 URL", () => {
    const target = "https://open.bigmodel.cn/api/paas/v4/chat/completions?foo=1&bar=2";
    expect(withProxy(target, { corsProxy: ARGON_PROXY }))
      .toBe(`${ARGON_PROXY}${encodeURIComponent(target)}`);
    expect(withProxy(target, { corsProxy: `  ${ARGON_PROXY}  ` }))
      .toBe(`${ARGON_PROXY}${encodeURIComponent(target)}`);
    expect(withProxy(target, { corsProxy: "   " })).toBe(target);
  });

  it("OpenAI / Anthropic / Gemini 与 listModels / callModelStream 均走代理编码拼接", async () => {
    const urls = [];
    vi.stubGlobal("fetch", vi.fn(async (url) => {
      urls.push(String(url));
      if (String(url).includes(encodeURIComponent("/models"))) {
        return new Response(JSON.stringify({ data: [{ id: "m1" }], models: [{ name: "models/g1", supportedGenerationMethods: ["generateContent"] }] }), {
          status: 200, headers: { "Content-Type": "application/json" },
        });
      }
      if (String(url).includes(encodeURIComponent("alt=sse"))) {
        const sse = 'data: {"choices":[{"delta":{"content":"ok"},"finish_reason":"stop"}]}\n\n';
        return new Response(sse, { status: 200, headers: { "Content-Type": "text/event-stream" } });
      }
      return new Response(JSON.stringify({
        choices: [{ message: { content: "ok" }, finish_reason: "stop" }],
        content: [{ type: "text", text: "ok" }],
        candidates: [{ content: { parts: [{ text: "ok" }] }, finishReason: "STOP" }],
      }), { status: 200, headers: { "Content-Type": "application/json" } });
    }));

    const base = { ...defaultConfig(), corsProxy: ARGON_PROXY, apiKey: "k-test" };
    await callModel({ ...base, provider: "zhipu", apiType: API_TYPES.OPENAI, endpoint: PROVIDERS.zhipu.endpoint, model: "glm-4.7-flash" }, "s", [{ role: "user", content: "hi" }]);
    await callModel({ ...base, provider: "anthropic", apiType: API_TYPES.ANTHROPIC, endpoint: PROVIDERS.anthropic.endpoint, model: "claude-sonnet-4-6" }, "s", [{ role: "user", content: "hi" }]);
    await callModel({ ...base, provider: "gemini", apiType: API_TYPES.GEMINI, endpoint: PROVIDERS.gemini.endpoint, model: "gemini-2.5-flash" }, "s", [{ role: "user", content: "hi" }]);
    await callModelStream({ ...base, provider: "openrouter", apiType: API_TYPES.OPENAI, endpoint: PROVIDERS.openrouter.endpoint, model: "openrouter/free" }, "s", [{ role: "user", content: "hi" }], () => {});
    await listModels({ ...base, provider: "nvidia", apiType: API_TYPES.OPENAI, endpoint: PROVIDERS.nvidia.endpoint });

    const small = applySmallChannel({
      ...base,
      smallChannel: { provider: "custom", endpoint: "https://relay.example/v1", apiKey: "sk-s", model: "m-small", corsProxy: "" },
    });
    await callModel(small, "s", [{ role: "user", content: "hi" }]);

    expect(urls).toEqual([
      ARGON_PROXY + encodeURIComponent(PROVIDERS.zhipu.endpoint),
      ARGON_PROXY + encodeURIComponent(PROVIDERS.anthropic.endpoint),
      ARGON_PROXY + encodeURIComponent(`${PROVIDERS.gemini.endpoint}/gemini-2.5-flash:generateContent?key=k-test`),
      ARGON_PROXY + encodeURIComponent(PROVIDERS.openrouter.endpoint),
      ARGON_PROXY + encodeURIComponent("https://integrate.api.nvidia.com/v1/models"),
      ARGON_PROXY + encodeURIComponent("https://relay.example/v1/chat/completions"),
    ]);
  });
});
