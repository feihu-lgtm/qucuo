// @vitest-environment jsdom
// 旧配置没有按模型记的思考档：读取时把当前档位记到当前模型名下，之后来回切模型才能各自取回。
import { beforeEach, describe, expect, it } from "vitest";
import { defaultConfig, loadConfig, saveConfig } from "./apiConfig.js";

beforeEach(() => localStorage.clear());

describe("思考档与服务商分存的迁移", () => {
  it("旧配置读取后当前档位记在当前模型名下，生效值一个不变", () => {
    localStorage.setItem("wuxia_mud_api_config", JSON.stringify({
      provider: "zhipu", apiType: "openai", apiKey: "zk", model: "glm-5.3", thinkingMode: "high", thinkingBudget: 2048,
    }));
    const cfg = loadConfig();
    expect(cfg).toMatchObject({ provider: "zhipu", apiKey: "zk", model: "glm-5.3", thinkingMode: "high", thinkingBudget: 2048 });
    expect(cfg.thinkingByModel).toEqual({ "zhipu:glm-5.3": { mode: "high", budget: 2048 } });
    expect(cfg.providerSlots).toEqual({});
  });

  it("新出厂与已迁移过的配置原样往返", () => {
    const cfg = { ...defaultConfig(), thinkingByModel: { "deepseek:deepseek-chat": { mode: "low", budget: 1024 } } };
    saveConfig(cfg);
    expect(loadConfig().thinkingByModel).toEqual({ "deepseek:deepseek-chat": { mode: "low", budget: 1024 } });
  });
});
