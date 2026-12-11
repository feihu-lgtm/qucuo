// 主叙事的 max_tokens 不得超过 Gemini / Vertex 的 65537 硬上限：
// 超限会让整条请求被上游 400 拒绝并掉到回退路由上，首 token 从几秒拖到一分钟。
import { describe, expect, it, beforeEach, vi } from "vitest";
import { defaultConfig, loadConfig, MAX_TOKENS_HARD_CAP, wordCountToMaxTokens } from "./apiConfig.js";
import { clampMaxTokensForProvider, PROVIDERS } from "./providers.js";

const mem = {};
vi.stubGlobal("localStorage", {
  getItem: (k) => (k in mem ? mem[k] : null),
  setItem: (k, v) => { mem[k] = String(v); },
  removeItem: (k) => { delete mem[k]; },
  clear: () => { for (const k of Object.keys(mem)) delete mem[k]; },
});

describe("max_tokens 硬上限", () => {
  beforeEach(() => localStorage.clear());

  it("字数换算出的上限不超过硬上限", () => {
    expect(wordCountToMaxTokens(900)).toBeLessThanOrEqual(MAX_TOKENS_HARD_CAP);
    expect(wordCountToMaxTokens(3000)).toBeLessThanOrEqual(MAX_TOKENS_HARD_CAP);
    expect(wordCountToMaxTokens(100000)).toBe(MAX_TOKENS_HARD_CAP);
    expect(defaultConfig().maxTokens).toBeLessThanOrEqual(MAX_TOKENS_HARD_CAP);
  });

  it("自定义 OpenAI 兼容渠道同样被夹住", () => {
    const cfg = { ...defaultConfig(), provider: "custom", model: "gemini-3.8-flash" };
    expect(clampMaxTokensForProvider(200000, cfg, PROVIDERS.custom)).toBe(MAX_TOKENS_HARD_CAP);
    expect(clampMaxTokensForProvider(12000, cfg, PROVIDERS.custom)).toBe(12000);
  });

  it("旧存档里的 200000 读出来就被夹回硬上限", () => {
    localStorage.setItem("wuxia_mud_api_config", JSON.stringify({
      ...defaultConfig(), maxTokens: 200000, targetWordCount: 900,
    }));
    expect(loadConfig().maxTokens).toBe(MAX_TOKENS_HARD_CAP);
  });
});
