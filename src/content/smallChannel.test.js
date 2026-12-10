// 小模型渠道：填全才接管、整套换渠道地址密钥模型并关思考并剥离非 OpenAI 专属字段；没填全原样沿用主配置。
import { describe, expect, it } from "vitest";
import {
  applySmallChannel, normalizeSmallChannelEndpoint, smallChannelOf, smallChannelReady,
  SMALL_CHANNEL_ENDPOINTS, SMALL_CHANNEL_PROVIDERS, switchSmallChannelProvider,
} from "./smallChannel.js";
import { PROVIDERS, providerApiType } from "../infra/providers.js";
import { defaultConfig } from "../infra/apiConfig.js";

const main = {
  ...defaultConfig(),
  provider: "anthropic",
  apiType: "anthropic",
  apiKey: "sk-main",
  model: "claude-sonnet-4-6",
  corsProxy: "https://p/?url=",
};

describe("小模型渠道", () => {
  it("出厂留空：开放智谱、OpenRouter、英伟达与自定义四路，不带任何默认密钥或模型", () => {
    expect(SMALL_CHANNEL_PROVIDERS).toEqual(["zhipu", "openrouter", "nvidia", "custom"]);
    expect(defaultConfig().smallChannel).toEqual({
      provider: "", endpoint: "", apiKey: "", model: "", corsProxy: "",
    });
    // 三家预设地址与供应商表同步，协议都是 OpenAI 兼容
    for (const id of Object.keys(SMALL_CHANNEL_ENDPOINTS)) {
      expect(SMALL_CHANNEL_ENDPOINTS[id]).toBe(PROVIDERS[id].endpoint);
      expect(providerApiType(id)).toBe("openai");
    }
    expect(providerApiType("custom")).toBe("openai");
  });

  it("渠道、自定义地址、密钥、模型缺一样都不接管，原样返回主配置", () => {
    for (const smallChannel of [
      { provider: "zhipu", apiKey: "k", model: "" },
      { provider: "zhipu", apiKey: "", model: "glm-4.7-flash" },
      { provider: "deepseek", apiKey: "k", model: "m" },
      { provider: "custom", endpoint: "", apiKey: "k", model: "m" },
      { provider: "custom", endpoint: "   ", apiKey: "k", model: "m" },
      { provider: "custom", endpoint: "https://relay.example/v1", apiKey: "", model: "m" },
      { provider: "custom", endpoint: "https://relay.example/v1", apiKey: "k", model: "" },
    ]) {
      const cfg = { ...main, smallChannel };
      expect(smallChannelReady(cfg)).toBe(false);
      expect(applySmallChannel(cfg, cfg)).toBe(cfg);
    }
  });

  it("预设三家填全后整套换过去：渠道、协议、地址、密钥、模型，关思考，代理空则沿用主配置", () => {
    const cfg = {
      ...main,
      thinkingMode: "high",
      smallChannel: { provider: "nvidia", apiKey: " nvapi-x ", model: "meta/llama-3.1-8b-instruct" },
    };
    const out = applySmallChannel({ ...cfg, maxTokens: 300 }, cfg);
    expect(out).toMatchObject({
      provider: "nvidia", apiType: "openai", endpoint: PROVIDERS.nvidia.endpoint,
      apiKey: "nvapi-x", model: "meta/llama-3.1-8b-instruct", thinkingMode: "off",
      corsProxy: "https://p/?url=", maxTokens: 300, smallChannelApplied: true,
    });
    const own = applySmallChannel(cfg, { ...cfg, smallChannel: { ...cfg.smallChannel, corsProxy: "https://mine/?u=" } });
    expect(own.corsProxy).toBe("https://mine/?u=");
  });

  it("custom 渠道支持完整 chat/completions URL、/v1 自动补全及非标准路径保留", () => {
    expect(normalizeSmallChannelEndpoint(" https://relay.example/v1/chat/completions/ "))
      .toBe("https://relay.example/v1/chat/completions");
    expect(normalizeSmallChannelEndpoint("https://relay.example/v1"))
      .toBe("https://relay.example/v1/chat/completions");
    expect(normalizeSmallChannelEndpoint("https://relay.example/api/v1/"))
      .toBe("https://relay.example/api/v1/chat/completions");
    expect(normalizeSmallChannelEndpoint("https://relay.example/custom/completions"))
      .toBe("https://relay.example/custom/completions");

    const cfg = {
      ...main,
      smallChannel: {
        provider: "custom",
        endpoint: "https://my-gateway.example/v1/",
        apiKey: " sk-custom ",
        model: " qwen2.5-7b ",
        corsProxy: "https://argonmeow.online/cors-proxy/?url=",
      },
    };
    expect(smallChannelReady(cfg)).toBe(true);
    expect(smallChannelOf(cfg)).toEqual({
      provider: "custom",
      endpoint: "https://my-gateway.example/v1/chat/completions",
      apiKey: "sk-custom",
      model: "qwen2.5-7b",
      corsProxy: "https://argonmeow.online/cors-proxy/?url=",
    });
    const out = applySmallChannel({ ...cfg, maxTokens: 400 }, cfg);
    expect(out).toMatchObject({
      provider: "custom",
      apiType: "openai",
      endpoint: "https://my-gateway.example/v1/chat/completions",
      apiKey: "sk-custom",
      model: "qwen2.5-7b",
      corsProxy: "https://argonmeow.online/cors-proxy/?url=",
      openaiAutoComplete: false,
      thinkingMode: "off",
      maxTokens: 400,
      smallChannelApplied: true,
    });
  });

  it("applySmallChannel 剥离主配置里的非 OpenAI 专属字段（vertexProject/vertexLocation/qwenMaxTokens 等）", () => {
    const vertexMain = {
      ...defaultConfig(),
      provider: "vertex",
      apiType: "vertex",
      vertexProject: "secret-proj",
      vertexLocation: "us-central1",
      vertexModel: "google/gemini-3.8-flash",
      qwenMaxTokens: 32768,
      thinkingBudget: 2048,
      topK: 40,
      temperature: 0.7,
      smallChannel: {
        provider: "custom",
        endpoint: "https://relay.example/v1/chat/completions",
        apiKey: "sk-small",
        model: "gpt-4o-mini",
      },
    };
    const out = applySmallChannel({ ...vertexMain, maxTokens: 500 }, vertexMain);
    expect(out.provider).toBe("custom");
    expect(out.apiType).toBe("openai");
    expect(out.temperature).toBe(0.7);
    expect(out.maxTokens).toBe(500);
    for (const field of ["vertexProject", "vertexLocation", "vertexModel", "qwenMaxTokens", "thinkingBudget", "topK"]) {
      expect(out).not.toHaveProperty(field);
    }
  });

  it("切换渠道按渠道分存草稿并隔离旧渠道的 Key/Model", () => {
    const zhipuCfg = { provider: "zhipu", endpoint: "", apiKey: "zp-key", model: "glm-4.7-flash", corsProxy: "https://p/" };
    const toCustom = switchSmallChannelProvider(zhipuCfg, "custom");
    expect(toCustom.provider).toBe("custom");
    expect(toCustom.apiKey).toBe("");
    expect(toCustom.model).toBe("");
    expect(toCustom.endpoint).toBe("");
    expect(toCustom.corsProxy).toBe("");
    expect(toCustom.drafts.zhipu).toEqual({ endpoint: "", apiKey: "zp-key", model: "glm-4.7-flash", corsProxy: "https://p/" });

    const editedCustom = { ...toCustom, endpoint: "https://relay.example/v1", apiKey: "c-key", model: "c-model" };
    const backToZhipu = switchSmallChannelProvider(editedCustom, "zhipu");
    expect(backToZhipu.provider).toBe("zhipu");
    expect(backToZhipu.apiKey).toBe("zp-key");
    expect(backToZhipu.model).toBe("glm-4.7-flash");
    expect(backToZhipu.corsProxy).toBe("https://p/");
    expect(backToZhipu.drafts.custom).toEqual({ endpoint: "https://relay.example/v1", apiKey: "c-key", model: "c-model", corsProxy: "" });
  });
});
