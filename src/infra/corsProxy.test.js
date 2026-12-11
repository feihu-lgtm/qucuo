import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchWithTimeout, withProxy } from "./apiTransport.js";
import { API_TYPES, callModel, callModelStream, defaultConfig, listModels } from "./apiConfig.js";
import { applySmallChannel } from "../content/smallChannel.js";
import { PROVIDERS } from "./providers.js";
import { classifyError } from "../utils/apiErrors.js";

const ARGON_PROXY = "https://argonmeow.online/cors-proxy/?url=";

afterEach(() => vi.unstubAllGlobals());

describe("corsProxy URL 拼接与编码", () => {
  it("OpenRouter 检测、非流式和流式聊天的所有请求头都能构造浏览器 Headers", async () => {
    const requests = [];
    vi.stubGlobal("fetch", vi.fn(async (_url, init) => {
      const headers = new Headers(init.headers);
      expect(headers.get("x-title")).toBe("Qucuo");
      expect(headers.get("http-referer")).toBe("https://feihu-lgtm.github.io/qucuo/");
      requests.push(init);
      if (!init.body) return new Response('{"data":[{"id":"openrouter/free"}]}');
      if (JSON.parse(init.body).stream) return new Response('data: {"choices":[{"delta":{"content":"ok"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n');
      return new Response('{"choices":[{"message":{"content":"ok"},"finish_reason":"stop"}]}');
    }));
    const cfg = { ...defaultConfig(), provider: "openrouter", apiType: API_TYPES.OPENAI, endpoint: PROVIDERS.openrouter.endpoint, model: "openrouter/free", apiKey: "test-ascii", corsProxy: ARGON_PROXY };
    expect(await listModels(cfg)).toEqual(["openrouter/free"]);
    await callModel(cfg, "test", [{ role: "user", content: "test" }]);
    await callModelStream(cfg, "test", [{ role: "user", content: "test" }], () => {});
    expect(requests).toHaveLength(3);
  });

  it.each(["String contains non ISO-8859-1 code point", "Cannot convert argument to a ByteString", "Headers: invalid header value"])("未发出的请求头构造错误不归为网络/鉴权：%s", async (message) => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError(message); }));
    const err = await fetchWithTimeout("https://example.com").catch((e) => e);
    expect(err.code).toBe("headers");
    expect(classifyError(err)).toMatchObject({ kind: "parameter", retryable: false });
    expect(classifyError(err, { connection: true }).connection.code).toBe("请求头");
  });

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
