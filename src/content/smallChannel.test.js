// 小模型渠道：填全才接管、整套换渠道地址密钥模型并关思考；没填全原样沿用主配置。
import { describe, expect, it } from "vitest";
import { applySmallChannel, smallChannelReady, SMALL_CHANNEL_ENDPOINTS, SMALL_CHANNEL_PROVIDERS } from "./smallChannel.js";
import { PROVIDERS, providerApiType } from "../infra/providers.js";
import { defaultConfig } from "../infra/apiConfig.js";

const main = { ...defaultConfig(), provider: "anthropic", apiType: "anthropic", apiKey: "sk-main", model: "claude-sonnet-4-6", corsProxy: "https://p/?url=" };

describe("小模型渠道", () => {
  it("出厂留空：只开放智谱、OpenRouter、英伟达三家，不带任何默认密钥或模型", () => {
    expect(SMALL_CHANNEL_PROVIDERS).toEqual(["zhipu", "openrouter", "nvidia"]);
    expect(defaultConfig().smallChannel).toEqual({ provider: "", apiKey: "", model: "", corsProxy: "" });
    // 三家地址与供应商表同步，协议都是 OpenAI 兼容
    for (const id of SMALL_CHANNEL_PROVIDERS) {
      expect(SMALL_CHANNEL_ENDPOINTS[id]).toBe(PROVIDERS[id].endpoint);
      expect(providerApiType(id)).toBe("openai");
    }
  });

  it("渠道、密钥、模型缺一样都不接管，原样返回主配置", () => {
    for (const smallChannel of [
      { provider: "zhipu", apiKey: "k", model: "" },
      { provider: "zhipu", apiKey: "", model: "glm-4.7-flash" },
      { provider: "deepseek", apiKey: "k", model: "m" },
    ]) {
      const cfg = { ...main, smallChannel };
      expect(smallChannelReady(cfg)).toBe(false);
      expect(applySmallChannel(cfg, cfg)).toBe(cfg);
    }
  });

  it("填全后整套换过去：渠道、协议、地址、密钥、模型，关思考，代理空则沿用主配置", () => {
    const cfg = { ...main, thinkingMode: "high", smallChannel: { provider: "nvidia", apiKey: " nvapi-x ", model: "meta/llama-3.1-8b-instruct" } };
    const out = applySmallChannel({ ...cfg, maxTokens: 300 }, cfg);
    expect(out).toMatchObject({
      provider: "nvidia", apiType: "openai", endpoint: PROVIDERS.nvidia.endpoint,
      apiKey: "nvapi-x", model: "meta/llama-3.1-8b-instruct", thinkingMode: "off",
      corsProxy: "https://p/?url=", maxTokens: 300, smallChannelApplied: true,
    });
    const own = applySmallChannel(cfg, { ...cfg, smallChannel: { ...cfg.smallChannel, corsProxy: "https://mine/?u=" } });
    expect(own.corsProxy).toBe("https://mine/?u=");
  });
});
