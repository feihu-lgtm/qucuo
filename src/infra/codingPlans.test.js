// 编程套餐（包月订阅）：各家官方 Base URL 照抄进来都能补成正确的对话地址；预设与小模型渠道、代理放行名单同步。
import { describe, expect, it } from "vitest";
import { PLAN_PROVIDER_IDS, PROVIDERS, normalizeOpenAIEndpoint, resolveOpenAIEndpoint, migrateProvider } from "./providers.js";
import { SMALL_CHANNEL_PLAN_ENDPOINTS, applySmallChannel, smallChannelOf } from "../content/smallChannel.js";
import { collectLlmProxyHosts } from "../../scripts/buildLlmProxyHosts.mjs";
import { defaultConfig } from "./apiConfig.js";

// 各家文档原样给出的 OpenAI 兼容 Base URL → 应发到的对话地址（2026 年 12 月官方文档）
const OFFICIAL_BASES = [
  ["https://ark.cn-beijing.volces.com/api/coding/v3", "volc-coding"],
  ["https://ark.cn-beijing.volces.com/api/plan/v3", "volc-agent"],
  ["https://open.bigmodel.cn/api/coding/paas/v4", "zhipu-coding"],
  ["https://api.z.ai/api/coding/paas/v4", "zhipu-coding"],
  ["https://coding.dashscope.aliyuncs.com/v1", "bailian-coding"],
  ["https://token-plan.cn-beijing.maas.aliyuncs.com/compatible-mode/v1", "bailian-tokenplan"],
  ["https://api.kimi.com/coding/v1", "kimi-code"],
  ["https://api.minimaxi.com/v1", "minimax-tokenplan"],
  ["https://api.lkeap.cloud.tencent.com/coding/v3", "tencent-coding"],
  ["https://qianfan.baidubce.com/v2/coding", "qianfan-coding"],
  ["https://qianfan.baidubce.com/v2/tokenplan/personal", "qianfan-coding"],
  ["https://maas-coding-api.cn-huabei-1.xf-yun.com/v2", "xfyun-coding"],
  ["https://api.stepfun.com/step_plan/v1", "stepfun-plan"],
  ["https://token-plan-cn.xiaomimimo.com/v1", "mimo-tokenplan"],
];

describe("编程套餐预设", () => {
  it("十二家都在，全走 OpenAI 兼容，带密钥格式与须知", () => {
    expect(PLAN_PROVIDER_IDS).toHaveLength(12);
    for (const id of PLAN_PROVIDER_IDS) {
      const p = PROVIDERS[id];
      expect(p.protocol).toBe("openai");
      expect(p.endpoint.endsWith("/chat/completions")).toBe(true);
      expect(p.planKeyHint).toBeTruthy();
      expect(p.planTerms).toBeTruthy();
    }
  });

  it("套餐地址不与同一家的按量接口混淆：火山不是 /api/v3，智谱带 /coding", () => {
    expect(PROVIDERS["volc-coding"].endpoint).not.toBe(PROVIDERS.volcengine.endpoint);
    expect(PROVIDERS["zhipu-coding"].endpoint).toContain("/api/coding/paas/v4");
    expect(PROVIDERS["stepfun-plan"].endpoint).toContain("/step_plan/v1");
  });

  it("小模型渠道的套餐地址与服务商表同步", () => {
    expect(Object.keys(SMALL_CHANNEL_PLAN_ENDPOINTS)).toEqual(PLAN_PROVIDER_IDS);
    for (const id of PLAN_PROVIDER_IDS) expect(SMALL_CHANNEL_PLAN_ENDPOINTS[id]).toBe(PROVIDERS[id].endpoint);
  });

  it("套餐的主机都进了代理放行名单", () => {
    const hosts = collectLlmProxyHosts();
    for (const id of PLAN_PROVIDER_IDS) {
      for (const url of [PROVIDERS[id].endpoint, ...PROVIDERS[id].altEndpoints.map((a) => a.url)]) {
        expect(hosts).toContain(new URL(url).hostname);
      }
    }
  });
});

describe("官方 Base URL 照抄进自定义也能补全", () => {
  it.each(OFFICIAL_BASES)("%s", (base) => {
    expect(resolveOpenAIEndpoint({ provider: "custom", endpoint: base })).toBe(`${base}/chat/completions`);
    expect(resolveOpenAIEndpoint({ provider: "custom", endpoint: `${base}/` })).toBe(`${base}/chat/completions`);
    // 勾了「自动补全」也不再多垫一段 /v1
    expect(normalizeOpenAIEndpoint(base, true)).toBe(`${base}/chat/completions`);
  });

  it("任意 /v2 /v3 /v4 收尾的版本化地址补 /chat/completions；别的非标准路径照旧原样", () => {
    expect(resolveOpenAIEndpoint({ provider: "custom", endpoint: "https://relay.example/x/v3" })).toBe("https://relay.example/x/v3/chat/completions");
    expect(resolveOpenAIEndpoint({ provider: "custom", endpoint: "https://relay.example/api/openai" })).toBe("https://relay.example/api/openai");
  });

  it("填了完整套餐地址的旧自定义配置，迁移后认出是哪家套餐", () => {
    expect(migrateProvider({ apiType: "openai", endpoint: PROVIDERS["tencent-coding"].endpoint }).provider).toBe("tencent-coding");
  });
});

describe("小模型走套餐", () => {
  const base = { ...defaultConfig(), provider: "deepseek", apiType: "openai", apiKey: "sk-main", model: "deepseek-chat" };

  it("选了套餐：默认用预设地址，换地区或照页面改过就用改过的", () => {
    const pick = (endpoint) => smallChannelOf({ smallChannel: { provider: "kimi-code", endpoint, apiKey: "sk-kimi-x", model: "kimi-for-coding" } });
    expect(pick("").endpoint).toBe(PROVIDERS["kimi-code"].endpoint);
    expect(pick("https://api.kimi.ai/coding/v1/chat/completions").endpoint).toBe("https://api.kimi.ai/coding/v1/chat/completions");
    expect(pick("https://api.kimi.ai/coding/v1").endpoint).toBe("https://api.kimi.ai/coding/v1/chat/completions");
  });

  it("接管小调用时整套换成套餐的渠道、地址、密钥、模型", () => {
    const cfg = { ...base, smallChannel: { provider: "volc-coding", endpoint: "", apiKey: "ark-k", model: "ark-code-latest" } };
    const out = applySmallChannel(cfg, cfg);
    expect(out).toMatchObject({
      provider: "volc-coding", apiType: "openai", apiKey: "ark-k", model: "ark-code-latest",
      endpoint: "https://ark.cn-beijing.volces.com/api/coding/v3/chat/completions",
    });
    expect(resolveOpenAIEndpoint(out)).toBe("https://ark.cn-beijing.volces.com/api/coding/v3/chat/completions");
  });
});

describe("套餐密钥被拒时写明套餐专属 Key", async () => {
  const { failureNotice } = await import("../utils/apiErrors.js");
  it("401 / 403 多一步提示；按量服务商不加", () => {
    const err = Object.assign(new Error("HTTP 401"), { httpStatus: 401 });
    const plan = failureNotice(err, { provider: { id: "bailian-coding", label: "阿里云百炼 Coding Plan", planKeyHint: "sk-sp- 开头的 Coding Plan 专属 Key" } });
    expect(plan.steps.join("\n")).toContain("sk-sp- 开头");
    const metered = failureNotice(err, { provider: { id: "deepseek", label: "DeepSeek" } });
    expect(metered.steps.join("\n")).not.toContain("套餐");
  });
});
