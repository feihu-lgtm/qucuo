import { describe, expect, it } from "vitest";
import { applyMainPatch, recordThinkingForModel, switchMainProvider, thinkingKey } from "./apiMemory.js";

const DEEPSEEK = { endpoint: "https://api.deepseek.com/chat/completions", models: ["deepseek-chat"], apiType: "openai" };
const ZHIPU = { endpoint: "https://open.bigmodel.cn/api/paas/v4/chat/completions", models: ["glm-5.2", "glm-5.3"], apiType: "openai" };
const CUSTOM = { endpoint: "https://api.openai.com/v1/chat/completions", models: [], apiType: "openai" };

const apply = (cfg, fields) => ({ ...cfg, ...fields });

describe("主模型：每家服务商各存一份", () => {
  const start = {
    provider: "deepseek", apiType: "openai", endpoint: DEEPSEEK.endpoint, apiKey: "sk-deepseek",
    model: "deepseek-chat", openaiAutoComplete: false, providerSlots: {},
  };

  it("切到没配过的服务商：Key 留空，不把上一家的 Key 带过去", () => {
    const next = apply(start, switchMainProvider(start, "zhipu", ZHIPU));
    expect(next.provider).toBe("zhipu");
    expect(next.apiKey).toBe("");
    expect(next.endpoint).toBe(ZHIPU.endpoint);
    expect(next.model).toBe("glm-5.2");
  });

  it("A → B → A：Key、地址、模型原样回来，B 填的也留着", () => {
    let cfg = apply(start, switchMainProvider(start, "zhipu", ZHIPU));
    cfg = apply(cfg, { apiKey: "zhipu-key", model: "glm-5.3", endpoint: "https://api.z.ai/api/paas/v4/chat/completions" });
    cfg = apply(cfg, switchMainProvider(cfg, "deepseek", DEEPSEEK));
    expect(cfg).toMatchObject({ provider: "deepseek", apiKey: "sk-deepseek", model: "deepseek-chat", endpoint: DEEPSEEK.endpoint });
    cfg = apply(cfg, switchMainProvider(cfg, "zhipu", ZHIPU));
    expect(cfg).toMatchObject({
      provider: "zhipu", apiKey: "zhipu-key", model: "glm-5.3", endpoint: "https://api.z.ai/api/paas/v4/chat/completions",
    });
  });

  it("自定义地址与自动补全也按家存；清单为空的服务商保留原模型名（中转沿用旧行为）", () => {
    let cfg = apply(start, switchMainProvider(start, "custom", CUSTOM));
    expect(cfg.model).toBe("deepseek-chat");
    cfg = apply(cfg, { endpoint: "https://relay.example/v1", openaiAutoComplete: true, apiKey: "relay" });
    cfg = apply(cfg, switchMainProvider(cfg, "deepseek", DEEPSEEK));
    cfg = apply(cfg, switchMainProvider(cfg, "custom", CUSTOM));
    expect(cfg).toMatchObject({ endpoint: "https://relay.example/v1", openaiAutoComplete: true, apiKey: "relay" });
  });

  it("选同一家不产生任何改动", () => {
    expect(switchMainProvider(start, "deepseek", DEEPSEEK)).toEqual({});
  });
});

describe("主模型：每个模型各记一份思考档", () => {
  const base = { provider: "zhipu", apiType: "openai", model: "glm-5.3", thinkingMode: "high", thinkingBudget: 1024 };

  it("改思考档记到当前「服务商:模型」名下", () => {
    const out = applyMainPatch(base, { thinkingMode: "low" });
    expect(out.thinkingByModel["zhipu:glm-5.3"]).toEqual({ mode: "low", budget: 1024 });
  });

  it("换模型取回该模型自己的档；没记过的模型沿用当前档", () => {
    let cfg = { ...base, thinkingByModel: recordThinkingForModel(base, {}) };
    cfg = apply(cfg, applyMainPatch(cfg, { model: "glm-5.2" }));
    expect(cfg.thinkingMode).toBe("high");
    cfg = apply(cfg, applyMainPatch(cfg, { thinkingMode: "off" }));
    cfg = apply(cfg, applyMainPatch(cfg, { model: "glm-5.3" }));
    expect(cfg.thinkingMode).toBe("high");
    cfg = apply(cfg, applyMainPatch(cfg, { model: "glm-5.2" }));
    expect(cfg.thinkingMode).toBe("off");
  });

  it("换服务商同样按目标模型取回", () => {
    let cfg = { ...base, thinkingByModel: { "deepseek:deepseek-chat": { mode: "medium", budget: 512 } } };
    cfg = apply(cfg, applyMainPatch(cfg, { provider: "deepseek", model: "deepseek-chat" }));
    expect(cfg).toMatchObject({ thinkingMode: "medium", thinkingBudget: 512 });
  });

  it("与思考、模型无关的字段原样通过", () => {
    expect(applyMainPatch(base, { temperature: 0.7 })).toEqual({ temperature: 0.7 });
  });

  it("Vertex 按 vertexModel 记", () => {
    expect(thinkingKey({ provider: "vertex", apiType: "vertex", vertexModel: "google/gemini-3.8-flash" }))
      .toBe("vertex:google/gemini-3.8-flash");
  });
});
