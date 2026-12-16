import { afterEach, describe, expect, it, vi } from "vitest";
import { callModel, defaultConfig, listModels } from "./apiConfig.js";
import { normalizeOpenAIEndpoint, openAIAutoCompleteMode, PROVIDERS, resolveOpenAIEndpoint } from "./providers.js";

afterEach(() => vi.unstubAllGlobals());

const customCfg = (endpoint, extra = {}) => ({
  ...defaultConfig(), provider: "custom", apiType: "openai", endpoint,
  apiKey: "gg-test", model: "pg-gemini-3.8-flash", streamEnabled: false, ...extra,
});

describe("自定义渠道地址 smart 档", () => {
  it("只填域名或填到 /v1 时补成完整对话地址", () => {
    expect(resolveOpenAIEndpoint(customCfg("https://gcli.ggchan.dev/"))).toBe("https://gcli.ggchan.dev/v1/chat/completions");
    expect(resolveOpenAIEndpoint(customCfg("https://gcli.ggchan.dev"))).toBe("https://gcli.ggchan.dev/v1/chat/completions");
    expect(resolveOpenAIEndpoint(customCfg("https://relay.example/v1/"))).toBe("https://relay.example/v1/chat/completions");
    expect(resolveOpenAIEndpoint(customCfg("http://127.0.0.1:8080"))).toBe("http://127.0.0.1:8080/v1/chat/completions");
  });

  it("完整地址与非标准路径原样发送，老用户不受影响", () => {
    expect(resolveOpenAIEndpoint(customCfg("https://relay.example/v1/chat/completions"))).toBe("https://relay.example/v1/chat/completions");
    expect(resolveOpenAIEndpoint(customCfg("https://relay.example/api/openai"))).toBe("https://relay.example/api/openai");
    expect(resolveOpenAIEndpoint(customCfg("https://relay.example/?key=1"))).toBe("https://relay.example/?key=1");
  });

  it("勾了自动补全仍一律补；内置服务商走 smart（只补域名与 /v1）", () => {
    expect(resolveOpenAIEndpoint(customCfg("https://relay.example/api/openai", { openaiAutoComplete: true })))
      .toBe("https://relay.example/api/openai/v1/chat/completions");
    expect(openAIAutoCompleteMode({ provider: "deepseek" })).toBe("smart");
    expect(normalizeOpenAIEndpoint("https://relay.example", false)).toBe("https://relay.example");
    expect(resolveOpenAIEndpoint({ provider: "deepseek", endpoint: "" })).toBe(PROVIDERS.deepseek.endpoint.replace(/\/+$/, ""));
  });
});

describe("发对话与列模型走同一条地址规则", () => {
  it("只填域名时，对话发到 /v1/chat/completions，不再打到站点首页", async () => {
    const urls = [];
    vi.stubGlobal("fetch", vi.fn(async (url) => {
      urls.push(String(url));
      return new Response(JSON.stringify({ choices: [{ message: { content: "ok" }, finish_reason: "stop" }] }), {
        status: 200, headers: { "Content-Type": "application/json" },
      });
    }));
    await callModel(customCfg("https://gcli.ggchan.dev/"), "system", [{ role: "user", content: "hello" }]);
    expect(urls[0]).toBe("https://gcli.ggchan.dev/v1/chat/completions");
  });

  it("列模型请求 /v1/models；补过的取不到时退回根路径 /models", async () => {
    const urls = [];
    vi.stubGlobal("fetch", vi.fn(async (url) => {
      urls.push(String(url));
      if (String(url).endsWith("/v1/models")) return new Response("not found", { status: 404 });
      return new Response(JSON.stringify({ data: [{ id: "pg-gemini-3.8-flash" }] }), {
        status: 200, headers: { "Content-Type": "application/json" },
      });
    }));
    await expect(listModels(customCfg("https://relay.example"))).resolves.toEqual(["pg-gemini-3.8-flash"]);
    expect(urls).toEqual(["https://relay.example/v1/models", "https://relay.example/models"]);
  });

  it("填了完整地址时列模型只请求一次", async () => {
    const urls = [];
    vi.stubGlobal("fetch", vi.fn(async (url) => {
      urls.push(String(url));
      return new Response(JSON.stringify({ data: [{ id: "m" }] }), { status: 200, headers: { "Content-Type": "application/json" } });
    }));
    await listModels(customCfg("https://relay.example/v1/chat/completions"));
    expect(urls).toEqual(["https://relay.example/v1/models"]);
  });
});

describe("内置服务商接中转站", () => {
  it("选了 OpenAI 却把地址改成中转的 /v1 或域名：补到对话路径；内置默认地址原样", async () => {
    const { resolveOpenAIEndpoint, PROVIDERS } = await import("./providers.js");
    expect(resolveOpenAIEndpoint({ provider: "openai", endpoint: "https://gcli.ggchan.dev/v1" })).toBe("https://gcli.ggchan.dev/v1/chat/completions");
    expect(resolveOpenAIEndpoint({ provider: "openai", endpoint: "https://gcli.ggchan.dev" })).toBe("https://gcli.ggchan.dev/v1/chat/completions");
    expect(resolveOpenAIEndpoint({ provider: "openai", endpoint: "https://relay.example/api/openai" })).toBe("https://relay.example/api/openai");
    expect(resolveOpenAIEndpoint({ provider: "openai", endpoint: "" })).toBe(String(PROVIDERS.openai.endpoint).replace(/\/+$/, ""));
  });
});
