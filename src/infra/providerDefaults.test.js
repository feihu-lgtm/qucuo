import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { defaultConfig, loadConfig, untouchedLegacyDefault } from "./apiConfig.js";
import { PROVIDERS, PROVIDER_DISPLAY_ORDER, orderedProviders } from "./providers.js";

// 出厂默认不再是 Anthropic；下拉里国内可直连的在前，Anthropic 不排第一。
const CONFIG_KEY = "wuxia_mud_api_config";
let store;
beforeEach(() => {
  store = {};
  globalThis.localStorage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
  };
});
afterEach(() => { delete globalThis.localStorage; });

describe("服务商顺序与出厂默认", () => {
  it("出厂默认是 DeepSeek / deepseek-chat", () => {
    const cfg = defaultConfig();
    expect(cfg.provider).toBe("deepseek");
    expect(cfg.apiType).toBe("openai");
    expect(cfg.endpoint).toBe(PROVIDERS.deepseek.endpoint);
    expect(cfg.model).toBe("deepseek-chat");
  });

  it("下拉顺序：DeepSeek 打头，Anthropic 不在前列，自定义压底，所有服务商都在", () => {
    const ids = orderedProviders().map((p) => p.id);
    expect(ids[0]).toBe("deepseek");
    expect(ids.indexOf("anthropic")).toBeGreaterThan(ids.indexOf("openrouter"));
    expect(ids.at(-1)).toBe("custom");
    expect([...ids].sort()).toEqual(Object.keys(PROVIDERS).sort());
    expect(new Set(PROVIDER_DISPLAY_ORDER).size).toBe(PROVIDER_DISPLAY_ORDER.length);
  });

  it("没动过的旧 Anthropic 出厂默认迁到新默认", () => {
    store[CONFIG_KEY] = JSON.stringify({ provider: "anthropic", apiType: "anthropic", endpoint: PROVIDERS.anthropic.endpoint, apiKey: "", model: "claude-sonnet-4-6", corsProxy: "https://p/?url=" });
    const cfg = loadConfig();
    expect(cfg.provider).toBe("deepseek");
    expect(cfg.model).toBe("deepseek-chat");
    expect(cfg.corsProxy).toBe("https://p/?url="); // 别的字段原样保留
  });

  it("填过密钥、改过地址或模型的 Anthropic 配置一律不动", () => {
    const base = { provider: "anthropic", apiType: "anthropic", endpoint: PROVIDERS.anthropic.endpoint, apiKey: "", model: "claude-sonnet-4-6" };
    expect(untouchedLegacyDefault({ ...base, apiKey: "sk-ant" }).provider).toBe("anthropic");
    expect(untouchedLegacyDefault({ ...base, endpoint: "https://relay.example/v1/messages" }).provider).toBe("anthropic");
    expect(untouchedLegacyDefault({ ...base, model: "claude-haiku-4-5-20251001" }).provider).toBe("anthropic");
    expect(untouchedLegacyDefault({ provider: "openai", apiKey: "" }).provider).toBe("openai");
  });
});
