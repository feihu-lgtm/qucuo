import { zhipuThinkingFields } from "./zhipuThinking.js";

const OPENAI = (id, label, endpoint, options = {}) => ({
  id, label, protocol: "openai", endpoint, altEndpoints: [], auth: "bearer", extraHeaders: {},
  thinking: "none", maxTokensField: "max_tokens", maxTokensCap: null,
  corsProxyRequired: false, models: [], ...options,
});

// 编程套餐（包月订阅）：OpenAI 兼容，Bearer 鉴权，额外带密钥格式与使用条款两句提示，界面在下拉里单列一组。
const PLAN = (id, label, endpoint, options = {}) => OPENAI(id, label, endpoint, {
  plan: true, planKeyHint: "", planTerms: "", ...options,
});

export const PROVIDERS = {
  openai: OPENAI("openai", "OpenAI 官方（ChatGPT）", "https://api.openai.com/v1/chat/completions", {
    thinking: "openai-effort", maxTokensField: "max_completion_tokens",
    models: ["gpt-5.6", "gpt-5.4-mini", "gpt-4.1"],
  }),
  anthropic: {
    id: "anthropic", label: "Anthropic Claude", protocol: "anthropic",
    endpoint: "https://api.anthropic.com/v1/messages", altEndpoints: [], auth: "x-api-key",
    extraHeaders: { "anthropic-dangerous-direct-browser-access": "true" }, thinking: "anthropic", maxTokensField: "max_tokens",
    maxTokensCap: null, corsProxyRequired: false,
    models: ["claude-sonnet-4-6", "claude-haiku-4-5-20251001"],
  },
  gemini: {
    id: "gemini", label: "Google Gemini", protocol: "gemini",
    endpoint: "https://generativelanguage.googleapis.com/v1beta/models", altEndpoints: [],
    auth: "query-key", extraHeaders: {}, thinking: "gemini", maxTokensField: "max_tokens",
    maxTokensCap: null, corsProxyRequired: false, models: ["gemini-3.8-flash", "gemini-3.7-flash", "gemini-3-flash-preview", "gemini-3.1-pro-preview", "gemini-2.5-flash", "gemini-2.5-pro", "gemini-4-argon", "gemini-4-hydrogen", "gemini-4-carbon"],
  },
  vertex: {
    id: "vertex", label: "Vertex AI", protocol: "vertex",
    endpoint: "https://aiplatform.googleapis.com/v1/projects/{project}/locations/global/endpoints/openapi/chat/completions",
    altEndpoints: [], auth: "adc", extraHeaders: {}, thinking: "vertex",
    maxTokensField: "max_tokens", maxTokensCap: null, corsProxyRequired: false,
    models: ["gemini-3.8-flash", "gemini-3.7-flash", "gemini-3-flash-preview", "gemini-3.1-pro-preview", "gemini-2.5-flash", "gemini-2.5-pro", "gemini-4-argon", "gemini-4-hydrogen", "gemini-4-carbon"],
  },
  openrouter: OPENAI("openrouter", "OpenRouter", "https://openrouter.ai/api/v1/chat/completions", {
    extraHeaders: { "HTTP-Referer": "https://feihu-lgtm.github.io/qucuo/", "X-Title": "Qucuo" },
    thinking: "openai-effort",
  }),
  deepseek: OPENAI("deepseek", "DeepSeek", "https://api.deepseek.com/chat/completions", {
    thinking: "deepseek", models: ["deepseek-chat", "deepseek-reasoner"],
  }),
  qwen: OPENAI("qwen", "通义千问", "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions", {
    altEndpoints: [{ label: "国际", url: "https://dashscope-intl.aliyuncs.com/compatible-mode/v1/chat/completions" }],
    thinking: "qwen-enable", maxTokensCap: 65536,
  }),
  moonshot: OPENAI("moonshot", "月之暗面 Kimi", "https://api.moonshot.cn/v1/chat/completions", {
    altEndpoints: [{ label: "国际", url: "https://api.moonshot.ai/v1/chat/completions" }],
    thinking: "moonshot",
    models: ["kimi-k2-0711-preview", "moonshot-v1-8k", "moonshot-v1-32k", "moonshot-v1-128k", "kimi-latest", "kimi-thinking-preview"],
  }),
  zhipu: OPENAI("zhipu", "智谱 GLM", "https://open.bigmodel.cn/api/paas/v4/chat/completions", {
    altEndpoints: [{ label: "z.ai", url: "https://api.z.ai/api/paas/v4/chat/completions" }],
    extraHeaders: { "Accept-Language": "en-US,en" }, thinking: "zhipu", corsProxyRequired: true,
    models: [
      "glm-5.2", "glm-5.4", "glm-5.3", "glm-5.3-flash", "glm-5.3-flashx",
      "glm-5-turbo", "glm-5v-turbo", "glm-5.1", "glm-5", "glm-4.7",
      "glm-4.7-flash", "glm-4.7-flashx", "glm-4.6", "glm-4.6v", "glm-4.6v-flash",
      "glm-4.6v-flashx", "glm-4.5v", "glm-4.5", "glm-4.5-air", "glm-4.5-x",
      "glm-4.5-airx", "glm-4.5-flash", "glm-4-32b-0414-128k", "autoglm-phone-multilingual",
    ],
  }),
  siliconflow: OPENAI("siliconflow", "硅基流动", "https://api.siliconflow.cn/v1/chat/completions", {
    altEndpoints: [{ label: "国际", url: "https://api.siliconflow.com/v1/chat/completions" }],
  }),
  minimax: OPENAI("minimax", "MiniMax", "https://api.minimaxi.com/v1/chat/completions", {
    altEndpoints: [{ label: "国际", url: "https://api.minimax.io/v1/chat/completions" }],
    models: [
      "MiniMax-M2.7", "MiniMax-M2.7-highspeed", "MiniMax-M2.5", "MiniMax-M2.5-highspeed",
      "MiniMax-M2.1", "MiniMax-M2.1-highspeed", "MiniMax-M2", "M2-her",
    ],
  }),
  // 英伟达 API 目录（build.nvidia.com）：OpenAI 兼容，Bearer 鉴权；免费档按官方条款只限开发测试用途。
  nvidia: OPENAI("nvidia", "英伟达 NIM", "https://integrate.api.nvidia.com/v1/chat/completions", {
    corsProxyRequired: true,
  }),
  volcengine: OPENAI("volcengine", "火山方舟·豆包", "https://ark.cn-beijing.volces.com/api/v3/chat/completions"),
  qianfan: OPENAI("qianfan", "百度千帆", "https://qianfan.baidubce.com/v2/chat/completions"),
  mistral: OPENAI("mistral", "Mistral", "https://api.mistral.ai/v1/chat/completions"),
  groq: OPENAI("groq", "Groq", "https://api.groq.com/openai/v1/chat/completions", {
    models: [
      "qwen/qwen3-32b", "deepseek-r1-distill-llama-70b", "gemma2-9b-it",
      "meta-llama/llama-4-scout-17b-16e-instruct", "meta-llama/llama-4-maverick-17b-128e-instruct",
      "llama-3.1-8b-instant", "llama-3.3-70b-versatile", "llama-guard-3-8b",
      "llama3-70b-8192", "llama3-8b-8192", "mistral-saba-24b",
    ],
  }),
  xai: OPENAI("xai", "xAI", "https://api.x.ai/v1/chat/completions", { thinking: "openai-effort" }),
  perplexity: OPENAI("perplexity", "Perplexity", "https://api.perplexity.ai/chat/completions", {
    thinking: "openai-effort",
    models: ["sonar", "sonar-pro", "sonar-reasoning", "sonar-reasoning-pro", "sonar-deep-research", "r1-1776"],
  }),
  fireworks: OPENAI("fireworks", "Fireworks AI", "https://api.fireworks.ai/inference/v1/chat/completions", { thinking: "openai-effort" }),
  together: OPENAI("together", "Together AI", "https://api.together.xyz/v1/chat/completions"),
  cohere: OPENAI("cohere", "Cohere", "https://api.cohere.ai/compatibility/v1/chat/completions", {
    models: [
      "c4ai-aya-23-8b", "c4ai-aya-23", "c4ai-aya-expanse-8b", "c4ai-aya-expanse-32b",
      "c4ai-aya-vision-8b", "c4ai-aya-vision-32b", "command", "command-r", "command-r-plus",
      "command-a-03-2025", "command-a-vision-07-2025",
    ],
  }),
  custom: OPENAI("custom", "自定义（OpenAI 兼容 · PG、中转站选这个）", "https://api.openai.com/v1/chat/completions", {
    thinking: "openai-effort",
  }),

  // ── 编程套餐（包月订阅）──────────────────────────────────────────────
  // 各家套餐都有独立的对话地址与专属密钥，和同一家的按量接口不通用：地址填错不扣套餐、另行计费，密钥混用直接被拒。
  // 地址、模型名、密钥格式均按 2026 年 12 月各家官方文档整理；套餐页面另有显示的，以套餐页面为准（地址可在「接口地址」里改）。
  // 思考字段：除智谱沿用智谱口径外一律不发（thinking: "none"），这些套餐背后挂着多家模型，乱发思考参数容易被拒。
  "volc-coding": PLAN("volc-coding", "火山方舟 Coding Plan", "https://ark.cn-beijing.volces.com/api/coding/v3/chat/completions", {
    planKeyHint: "方舟控制台的 API Key（企业版用 Coding Plan 专属 Key）",
    planTerms: "官方定位是个人开发、编程工具场景。地址不能填成方舟的 /api/v3，那条是按量接口，不扣套餐额度、另行计费。",
    models: [
      "ark-code-latest", "doubao-seed-2.1-pro", "doubao-seed-evolving", "glm-5.3", "glm-5.3-flash",
      "deepseek-v4-pro", "deepseek-v4-flash", "deepseek-v4.1-flash", "kimi-k3.1-pro", "kimi-k2.8-preview",
    ],
  }),
  "volc-agent": PLAN("volc-agent", "火山方舟 Agent Plan", "https://ark.cn-beijing.volces.com/api/plan/v3/chat/completions", {
    planKeyHint: "Agent Plan 专属 Key（与方舟按量 Key 不通用）",
    planTerms: "官方文档以编程与智能体工具为主要场景。",
    models: ["ark-code-latest"],
  }),
  "zhipu-coding": PLAN("zhipu-coding", "智谱 GLM Coding Plan", "https://open.bigmodel.cn/api/coding/paas/v4/chat/completions", {
    altEndpoints: [{ label: "z.ai 国际站", url: "https://api.z.ai/api/coding/paas/v4/chat/completions" }],
    extraHeaders: { "Accept-Language": "en-US,en" }, thinking: "zhipu", corsProxyRequired: true,
    planKeyHint: "订阅了 Coding Plan 的智谱 API Key",
    planTerms: "国内站条款写明只限官方列出的工具使用；国际站 z.ai 把 SillyTavern 列为尽力服务的通用工具。地址里少了 /coding 就走按量接口。",
    models: ["glm-5.2", "glm-5.1", "glm-5", "glm-5-turbo", "glm-4.7", "glm-4.5-air"],
  }),
  "bailian-coding": PLAN("bailian-coding", "阿里云百炼 Coding Plan", "https://coding.dashscope.aliyuncs.com/v1/chat/completions", {
    planKeyHint: "sk-sp- 开头的 Coding Plan 专属 Key",
    planTerms: "条款写明严禁以 API 调用的形式用于自定义应用，只限编程工具，违规可能暂停订阅或封禁 Key。模型名区分大小写、须与清单逐字一致。",
    models: ["qwen3.7-plus", "qwen3.6-plus", "kimi-k2.5", "glm-5", "MiniMax-M2.5", "qwen3.5-plus"],
  }),
  "bailian-tokenplan": PLAN("bailian-tokenplan", "阿里云百炼 Token Plan", "https://token-plan.cn-beijing.maas.aliyuncs.com/compatible-mode/v1/chat/completions", {
    planKeyHint: "Token Plan 专属 Key（sk-sp- 开头，个人版与团队版各自专属）",
    planTerms: "条款写明严禁 API 调用，只限编程工具与智能体工具，违规可能暂停订阅或封禁 Key。",
  }),
  "kimi-code": PLAN("kimi-code", "Kimi Code 会员", "https://api.kimi.com/coding/v1/chat/completions", {
    altEndpoints: [{ label: "海外", url: "https://api.kimi.ai/coding/v1/chat/completions" }],
    planKeyHint: "Kimi Code 控制台创建的 Key（sk-kimi- 开头）",
    planTerms: "会员权益专为编程场景设计，篡改客户端标识算违规。网页发出的请求带的是浏览器真实标识，官方是否放行未经验证。",
    models: ["kimi-for-coding", "kimi-for-coding-highspeed", "k3", "k3-256k"],
  }),
  "minimax-tokenplan": PLAN("minimax-tokenplan", "MiniMax Token Plan", "https://api.minimaxi.com/v1/chat/completions", {
    altEndpoints: [{ label: "国际", url: "https://api.minimax.io/v1/chat/completions" }],
    planKeyHint: "sk-cp- 开头的 Token Plan Key（与按量 Key 不通用）",
    planTerms: "地址与按量接口相同，靠 Key 区分扣套餐还是扣余额。Token Plan 面向智能体、编程与多模态应用。",
    models: ["MiniMax-M2.7", "MiniMax-M2.7-highspeed"],
  }),
  "tencent-coding": PLAN("tencent-coding", "腾讯云 Coding Plan", "https://api.lkeap.cloud.tencent.com/coding/v3/chat/completions", {
    planKeyHint: "sk-sp- 开头的 Coding Plan 专属 Key",
    planTerms: "条款写明严禁以 API 调用的形式用于自定义应用，只限编程工具，违规可能暂停订阅或封禁 Key。",
    models: ["tc-code-latest", "glm-5", "kimi-k2.5", "minimax-m2.5"],
  }),
  "qianfan-coding": PLAN("qianfan-coding", "百度千帆 Coding / Token Plan", "https://qianfan.baidubce.com/v2/coding/chat/completions", {
    altEndpoints: [{ label: "Token Plan 个人版", url: "https://qianfan.baidubce.com/v2/tokenplan/personal/chat/completions" }],
    planKeyHint: "千帆订阅管理页的套餐专属 Key",
    planTerms: "条款写明只可在编程工具中使用，禁止用于自定义应用，违规可能限流、停用订阅或封号。",
    models: ["qianfan-code-latest", "glm-5", "minimax-m2.5", "kimi-k2.5"],
  }),
  "xfyun-coding": PLAN("xfyun-coding", "讯飞星辰 Coding Plan", "https://maas-coding-api.cn-huabei-1.xf-yun.com/v2/chat/completions", {
    planKeyHint: "Coding Plan 专属 Key（只能用于套餐接口）",
    planTerms: "套餐走独立的 maas-coding-api 地址，与常规推理的 maas-api 不能混用。",
    models: ["astron-code-latest", "xsparkx2", "xsparkx2flash", "xopglm51", "xopglm5", "xopdeepseekv4pro", "xopdeepseekv4flash"],
  }),
  "stepfun-plan": PLAN("stepfun-plan", "阶跃星辰 Step Plan", "https://api.stepfun.com/step_plan/v1/chat/completions", {
    altEndpoints: [{ label: "国际", url: "https://api.stepfun.ai/step_plan/v1/chat/completions" }],
    planKeyHint: "阶跃开放平台的 API Key（与按量同一把）",
    planTerms: "同一把 Key 走普通的 /v1 地址扣现金余额，走 /step_plan/v1 才扣套餐额度。官方定位是 AI 编码智能体场景。",
    models: ["step-3.5-flash-2603", "step-3.5-flash", "step-3.7-flash", "step-router-v1"],
  }),
  "mimo-tokenplan": PLAN("mimo-tokenplan", "小米 MiMo Token Plan", "https://token-plan-cn.xiaomimimo.com/v1/chat/completions", {
    altEndpoints: [
      { label: "新加坡", url: "https://token-plan-sgp.xiaomimimo.com/v1/chat/completions" },
      { label: "欧洲", url: "https://token-plan-ams.xiaomimimo.com/v1/chat/completions" },
    ],
    planKeyHint: "tp-（个人版）或 ttp-（团队版）开头的 Token Plan Key",
    planTerms: "官方说明地址以套餐页面显示为准；和这里预设的不一样时，到「接口地址」里改成页面上那条。",
  }),
};

// 编程套餐的 id，按 PROVIDERS 里的书写顺序
export const PLAN_PROVIDER_IDS = Object.freeze(Object.values(PROVIDERS).filter((p) => p.plan).map((p) => p.id));

// 服务商下拉的展示顺序：国内可直连的在前，海外的在后，自定义压底。
// 只管界面上怎么排，不改 PROVIDERS 本身（迁移、端点匹配等逻辑照旧按对象遍历）。
export const PROVIDER_DISPLAY_ORDER = Object.freeze([
  "custom", "deepseek", "qwen", "moonshot", "zhipu", "siliconflow", "volcengine", "minimax", "qianfan",
  "openrouter", "gemini", "vertex", "openai", "anthropic", "xai", "mistral", "groq",
  "perplexity", "fireworks", "together", "cohere", "nvidia",
  "volc-coding", "volc-agent", "zhipu-coding", "bailian-coding", "bailian-tokenplan", "kimi-code",
  "minimax-tokenplan", "tencent-coding", "qianfan-coding", "xfyun-coding", "stepfun-plan", "mimo-tokenplan",
]);

export function orderedProviders(providers = PROVIDERS) {
  const listed = PROVIDER_DISPLAY_ORDER.filter((id) => providers[id]).map((id) => providers[id]);
  const rest = Object.values(providers).filter((p) => !PROVIDER_DISPLAY_ORDER.includes(p.id));
  // 自定义（OpenAI 兼容）排第一：PG、公益站、中转站都选它，也是出厂默认
  const custom = listed.filter((p) => p.id === "custom");
  return [...custom, ...listed.filter((p) => p.id !== "custom"), ...rest];
}

export const QWEN_DEFAULT_ENDPOINT = PROVIDERS.qwen.endpoint;
export const QWEN_MAX_TOKENS_CAP = 32768;

export const DEFAULT_ENDPOINTS = {
  anthropic: PROVIDERS.anthropic.endpoint,
  openai: PROVIDERS.openai.endpoint,
  gemini: PROVIDERS.gemini.endpoint,
  qwen: PROVIDERS.qwen.endpoint,
};

const trimSlashes = value => String(value || "").trim().replace(/\/+$/, "");

export function providerApiType(providerId) {
  const provider = PROVIDERS[providerId] || PROVIDERS.custom;
  if (provider.protocol === "anthropic" || provider.protocol === "gemini" || provider.protocol === "vertex") return provider.protocol;
  return providerId === "qwen" ? "qwen" : "openai";
}

export function migrateProvider(cfg = {}) {
  const source = cfg && typeof cfg === "object" ? cfg : {};
  const savedProvider = Object.prototype.hasOwnProperty.call(PROVIDERS, source.provider) ? source.provider : "";
  let providerId = savedProvider && (!source.apiType || providerApiType(savedProvider) === source.apiType)
    ? savedProvider : "";

  if (!providerId) {
    if (["anthropic", "gemini", "vertex"].includes(source.apiType)) providerId = source.apiType;
    const endpoint = trimSlashes(source.endpoint);
    if (!providerId && (!source.apiType || ["openai", "qwen"].includes(source.apiType))) {
      const protocol = source.apiType ? "openai" : null;
      providerId = Object.values(PROVIDERS).find(provider =>
        provider.id !== "custom" && (!protocol || provider.protocol === protocol) &&
        [provider.endpoint, ...provider.altEndpoints.map(alt => alt.url)].some(url => trimSlashes(url) === endpoint),
      )?.id || "";
      if (!providerId && endpoint === "https://api.deepseek.com/v1/chat/completions") providerId = "deepseek";
    }
    if (!providerId && source.apiType === "qwen") providerId = "qwen";
    if (!providerId && source.apiType === "openai" && endpoint === trimSlashes(PROVIDERS.openai.endpoint)) providerId = "openai";
    if (!providerId) providerId = "custom";
  }

  return { ...source, provider: providerId, apiType: providerApiType(providerId) };
}

export function isDefaultEndpoint(endpoint) {
  if (!String(endpoint || "").trim()) return true;
  const normalized = trimSlashes(endpoint);
  return Object.values(PROVIDERS).some(provider =>
    [provider.endpoint, ...provider.altEndpoints.map(alt => alt.url)]
      .some(url => trimSlashes(url) === normalized),
  ) || normalized === "https://api.deepseek.com/v1/chat/completions";
}

// 地址只有域名（没有路径、查询串）时为真。
function isBareOrigin(url) {
  try {
    const parsed = new URL(url);
    return (parsed.pathname === "" || parsed.pathname === "/") && !parsed.search && !parsed.hash;
  } catch {
    return false;
  }
}

// autoComplete 三档：
// - true：用户勾了「自动补全地址」，缺什么补什么；
// - "smart"：自定义渠道默认档，只补必然发错的地址——只填域名（会把对话发到站点首页）、填到 /v1 /v2 /v3 这类
//   版本号为止，以及各家官方文档原样给出的 Base URL（含各编程套餐）；
//   填了完整地址或任何别的路径（如 /api/openai）一律原样发送，老用户行为不变；
// - false：不补（现已不用于 OpenAI 兼容服务商）。
// 内置服务商也走 smart：玩家选了「OpenAI」等内置项却把地址改成中转站的域名或 /v1，
// 原样发送会打到网页（HTTP 404）；内置默认地址都是完整路径，smart 不会改动它们。
// 各家官方文档给的 Base URL（内置地址去掉 /chat/completions）：玩家照文档原样贴进来时，认得出就补全。
// 套餐的 Base URL 五花八门（/api/coding/v3、/api/coding/paas/v4、/v2/coding、/step_plan/v1……），
// 只认 /v1 会把它们原样发出去打成 404，所以先查这张表。
let knownBases = null;
function knownOpenAIBases() {
  if (!knownBases) {
    knownBases = new Set();
    for (const provider of Object.values(PROVIDERS)) {
      if (provider.protocol !== "openai") continue;
      for (const url of [provider.endpoint, ...provider.altEndpoints.map((alt) => alt.url)]) {
        if (!url.includes("{") && url.endsWith("/chat/completions")) knownBases.add(url.slice(0, -"/chat/completions".length));
      }
    }
  }
  return knownBases;
}

// 以 /v加数字 收尾（/v1、/v2、/v3、/v4）是 OpenAI 式带版本号的 Base URL，后面接 /chat/completions。
const VERSIONED_BASE = /\/v\d+$/;

export function normalizeOpenAIEndpoint(endpoint, autoComplete = false) {
  const url = String(endpoint || "").trim().replace(/\/+$/, "");
  if (!autoComplete || !url) return url;
  if (url.endsWith("/chat/completions")) return url;
  if (knownOpenAIBases().has(url) || VERSIONED_BASE.test(url)) return url + "/chat/completions";
  if (autoComplete === "smart" && !isBareOrigin(url)) return url;
  return url + "/v1/chat/completions";
}

// 补全档位：自定义渠道勾了开关就全补；其余（含内置服务商）走 smart。
export function openAIAutoCompleteMode(cfg, provider = PROVIDERS[cfg?.provider] || PROVIDERS.custom) {
  if (provider.id === "custom" && cfg?.openaiAutoComplete) return true;
  return "smart";
}

// OpenAI 兼容渠道实际发对话的地址（不含 CORS 代理改写）。发对话、列模型、设置页预览共用这一条规则。
export function resolveOpenAIEndpoint(cfg, provider = PROVIDERS[cfg?.provider] || PROVIDERS.custom) {
  return normalizeOpenAIEndpoint(cfg?.endpoint || provider.endpoint, openAIAutoCompleteMode(cfg, provider));
}

export function normalizeAnthropicEndpoint(endpoint) {
  const url = String(endpoint || "").trim().replace(/\/+$/, "");
  if (url.endsWith("/messages")) return url;
  if (url.endsWith("/v1")) return url + "/messages";
  return url + "/v1/messages";
}

export function normalizeGeminiBase(endpoint) {
  let url = String(endpoint || "").trim().replace(/\/+$/, "");
  url = url.replace(/\/models\/[^/]+:generateContent.*$/, "/models");
  if (url.endsWith("/models")) return url;
  if (/\/v1(beta)?$/.test(url)) return url + "/models";
  return url + "/v1beta/models";
}

// Gemini / Vertex 的 maxOutputTokens 上限是 65537（不含），超过整条请求直接 400。
// 自定义 OpenAI 兼容渠道常接到 Gemini 上，所以这条硬上限对所有供应商都生效。
export const MAX_TOKENS_HARD_CAP = 65536;

function clampToHardCap(value) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(1, Math.min(n, MAX_TOKENS_HARD_CAP)) : value;
}

export function clampMaxTokensForProvider(maxTokens, cfg, provider = PROVIDERS[cfg?.provider] || PROVIDERS.custom) {
  if (provider.id === "qwen") {
    const override = Number(cfg.qwenMaxTokens);
    const cap = override > 0 ? Math.min(override, provider.maxTokensCap) : QWEN_MAX_TOKENS_CAP;
    const requested = Number(maxTokens);
    return clampToHardCap(Math.max(1, Math.min(Number.isFinite(requested) ? requested : cap, cap)));
  }
  if (provider.id === "vertex") return Math.min(maxTokens ?? 65535, 65535);
  const modelCap = provider.id === "minimax" && cfg.model === "M2-her" ? 2048 : provider.maxTokensCap;
  if (modelCap == null) return clampToHardCap(maxTokens);
  const requested = Number(maxTokens);
  return clampToHardCap(Math.max(1, Math.min(Number.isFinite(requested) ? requested : modelCap, modelCap)));
}

export const ZHIPU_THINKING_TOKEN_FLOOR = 1024;

export function thinkingEffort(cfg) {
  const mode = cfg.thinkingMode || "off";
  const budget = Number(cfg.thinkingBudget) || 0;
  return mode === "custom"
    ? (budget <= 0 ? "off" : budget < 1024 ? "low" : budget < 4096 ? "medium" : "high")
    : mode;
}

const THINKING_BUDGET_BY_MODE = { low: 512, medium: 2048, high: 8192 };

// WIRE-1B：Gemini 型号识别的唯一口径。先去空白、剥掉任意多层服务商前缀
// （google/、google-vertex/、opencode-go/、aistudio/pg/ 等），再按版本分档：
//   2.5 走 thinkingBudget；3.x / 4.x 走 thinkingLevel（原生）或 reasoning_effort（兼容）。
// 公益站/中转常在型号前挂横杠渠道前缀（pg-、a-、假流式-、抗截断- 等，且各站随时会换），
// 不枚举前缀，直接取出名字里的 gemini-… 核心段。
export function normalizeGeminiModelId(model) {
  const id = String(model || "").trim().replace(/^(?:[\w.-]+\/)+/, "");
  const core = id.match(/(?:^|[^a-z0-9])(gemini-[\w.-]+)$/i);
  return core ? core[1] : id;
}

// 型号名自带思考档后缀（如 pg-gemini-4-neon-high）：档位由渠道按名字定，曲措不再另发 reasoning_effort，免得两头冲突。
export function hasGeminiEffortSuffix(model) {
  return /^gemini-.+-(?:minimal|low|medium|high)$/i.test(normalizeGeminiModelId(model));
}

export function isGemini25Model(model) {
  return /^gemini-2\.5(?:-|$)/i.test(normalizeGeminiModelId(model));
}

export function isGeminiLevelThinkingModel(model) {
  return /^gemini-(?:3(?:\.\d+)?|4(?:\.\d+)?)(?:-|$)/i.test(normalizeGeminiModelId(model));
}

// 关思考时的最低安全档：只有实测支持 minimal 的 3 / 3.5 / 3.6 flash 与 3.1 / 3.5 flash-lite
// 返回 minimal；3.7 / 3.8 flash、各 pro、全系 4.x、2.5 与未知新型号一律 low（minimal 会 400）。
export function geminiMinThinkingLevel(model) {
  const id = normalizeGeminiModelId(model);
  return /^gemini-3(?:\.[56])?-flash(?:-preview)?$/i.test(id) || /^gemini-3\.[15]-flash-lite(?:-preview)?$/i.test(id)
    ? "minimal"
    : "low";
}

function supportsOpenAIReasoning(model) {
  return /^(?:o1|o3(?:-[\w.-]+)?|o4-mini(?:-[\w.-]+)?|gpt-5(?:[.-][\w.-]+)?|gpt-6-astra(?:-[\w.-]+)?)$/i.test(model || "");
}

export function applyThinkingOpenAI(body, cfg, provider, vertex, opts = {}) {
  const effort = thinkingEffort(cfg);
  const enabled = effort !== "off";
  switch (provider.thinking) {
    case "vertex":
      body.reasoning_effort = vertex.vertexReasoningEffort(body.model, effort);
      break;
    case "qwen-enable":
      body.enable_thinking = enabled;
      break;
    case "deepseek":
      body.thinking = { type: enabled ? "enabled" : "disabled" };
      if (enabled) body.reasoning_effort = effort;
      break;
    case "zhipu": {
      // 智谱按型号分族换算（口径见 zhipuThinking.js）：5.3 起不能关思考、只认 low/high/max；
      // 短调用（disableThinking）一律取该型号允许的最低档。
      const fields = zhipuThinkingFields(body.model || cfg.model, opts.disableThinking ? "off" : effort);
      delete body.thinking;
      delete body.reasoning_effort;
      Object.assign(body, fields);
      // 开着思考时思考与答案共用 max_tokens：连接测试（200）、听意这类短调用给思考留 1024 的底，免得答案被吃空。
      const field = provider.maxTokensField || "max_tokens";
      if (fields.thinking?.type === "enabled" && Number(body[field]) < ZHIPU_THINKING_TOKEN_FLOOR) {
        body[field] = ZHIPU_THINKING_TOKEN_FLOOR;
      }
      break;
    }
    case "moonshot":
      body.thinking = { type: enabled ? "enabled" : "disabled" };
      break;
    case "openai-effort":
      // OpenRouter 守自己的 body.reasoning 契约，先判，不被 Gemini 口径覆盖。
      // A1 / WIRE-1B：Gemini 2.5 至 4.x 走 OpenAI 兼容协议必须显式下发 reasoning_effort——
      // 不识别的中转默认档会狂烧思考 token。思考关=该型号最低安全档（绝不发 minimal 给不支持的型号，
      // 也绝不发 none）；绝不同时下 extra_body.google.thinking_config。
      if (provider.id === "openrouter") {
        body.reasoning = enabled ? { exclude: false, effort } : { exclude: true };
      } else if (isGeminiLevelThinkingModel(cfg.model || body.model) || isGemini25Model(cfg.model || body.model)) {
        if (!hasGeminiEffortSuffix(cfg.model || body.model)) {
          body.reasoning_effort = enabled ? effort : geminiMinThinkingLevel(cfg.model || body.model);
        }
        delete body.extra_body;
      } else if (enabled && (
        supportsOpenAIReasoning(cfg.model) ||
        (provider.id === "custom" && /^koboldcpp\/.+$/i.test(cfg.model || ""))
      )) {
        body.reasoning_effort = cfg.model === "gpt-5.3-chat-latest" ? "medium" : effort;
      } else if (enabled && !["openai", "custom"].includes(provider.id)) {
        body.reasoning_effort = provider.id === "xai" && effort !== "high" ? "low" : effort;
      }
      break;
  }
  applyShortCallOpenAI(body, provider, opts);
}

// 识别/分类这类短调用（opts.disableThinking）：Gemini 2.5 在 Vertex 上即便 reasoning_effort=low 也会思考，
// 思考 token 吃光输出预算后 JSON 被截断；改用 thinking_budget 关掉思考（2.5 Pro 不能为 0，取下限 128）。
// opts.jsonOnly：对文档确认支持 response_format 的服务请求 JSON 输出。
const JSON_MODE_PROVIDERS = new Set(["vertex", "openai", "deepseek"]);

export function applyShortCallOpenAI(body, provider, opts = {}) {
  const model = normalizeGeminiModelId(body.model);
  const gemini = isGeminiLevelThinkingModel(model) || isGemini25Model(model);
  // 短调用关思考：Gemini 在 OpenAI 兼容通道压到该型号最低安全档，与主链互不叠加
  // （主链 delete extra_body，此处不下 extra_body）；OpenRouter 守自己的契约不动。
  if (opts.disableThinking && provider.thinking === "openai-effort" && provider.id !== "openrouter" && gemini && !hasGeminiEffortSuffix(model)) {
    body.reasoning_effort = geminiMinThinkingLevel(model);
  }
  // Vertex：2.5 用 thinking_budget 关思考（2.5 Pro 下限 128）；3.x / 4.x 必须覆盖主链档位，
  // 否则主设置 high 时短调用照带 reasoning_effort=high 出去。
  if (opts.disableThinking && provider.thinking === "vertex") {
    if (isGemini25Model(model)) {
      delete body.reasoning_effort;
      body.extra_body = { google: { thinking_config: { thinking_budget: /pro/i.test(model) ? 128 : 0, include_thoughts: false } } };
    } else {
      body.reasoning_effort = geminiMinThinkingLevel(model);
    }
  }
  if (opts.jsonOnly && JSON_MODE_PROVIDERS.has(provider.id)) body.response_format = { type: "json_object" };
  // 原生结构化输出：文档确认支持 json_schema 的三家挂 strict schema；其余兼容服务商退回 json_object。
  if (opts.schema) {
    if (["openai", "vertex", "openrouter"].includes(provider.id)) {
      // schema 带 strictCompatible:false 元数据（开放词条对象等不满足 OpenAI strict subset
      // 的形状）时回退 json_object 免服务端 400——本地 validateJsonSchema 校验照常。
      if (opts.schema.strictCompatible === false) {
        body.response_format = { type: "json_object" };
      } else {
        body.response_format = { type: "json_schema", json_schema: { name: opts.schema.name, strict: true, schema: opts.schema.schema } };
      }
    } else {
      body.response_format = { type: "json_object" };
    }
  }
}

// WIRE-1B 原生 generateContent 的思考配置：
//   3.x / 4.x：恒下发 thinkingLevel——关思考时取最低安全档，省略会被服务端默认高思考吃光输出；
//   2.5：thinkingBudget，2.5 Pro 下限 128（传 0 会 400），思考关时也兜底下限；
//   更早型号（2.0 等）：思考关且无显式预算时不注入 thinkingConfig，免老模型 400。
export function applyThinkingGemini(genConfig, cfg, opts = {}) {
  const id = normalizeGeminiModelId(cfg.model);
  const mode = cfg.thinkingMode || "off";
  const effort = thinkingEffort(cfg);
  const explicit = opts?.thinkingBudget !== undefined;
  const rawBudget = mode === "custom" ? Math.max(0, Number(cfg.thinkingBudget) || 0) : THINKING_BUDGET_BY_MODE[mode] || 0;
  if (isGeminiLevelThinkingModel(id)) {
    genConfig.thinkingConfig = { thinkingLevel: opts?.disableThinking || effort === "off" ? geminiMinThinkingLevel(id) : effort };
  } else if (isGemini25Model(id)) {
    const minBudget = /pro/i.test(id) ? 128 : 0;
    const budget = opts?.disableThinking ? (explicit ? Number(opts.thinkingBudget) || 0 : minBudget) : rawBudget;
    genConfig.thinkingConfig = { thinkingBudget: Math.max(minBudget, budget) };
  } else if (explicit) {
    genConfig.thinkingConfig = { thinkingBudget: Math.max(0, Number(opts.thinkingBudget) || 0) };
  } else if (!opts?.disableThinking && mode !== "off") {
    genConfig.thinkingConfig = { thinkingBudget: rawBudget };
  }
}

export function applyThinkingAnthropic(body, cfg, maxTokens) {
  const mode = cfg.thinkingMode || "off";
  if (mode === "off") return;
  const budget = mode === "custom" ? (Number(cfg.thinkingBudget) || 0) : THINKING_BUDGET_BY_MODE[mode] || 0;
  if (budget > 0 && budget < maxTokens) {
    body.thinking = { type: "enabled", budget_tokens: budget };
    delete body.temperature;
    delete body.top_p;
    delete body.top_k;
  }
}

export const API_TYPES = {
  ANTHROPIC: "anthropic",
  OPENAI: "openai",
  GEMINI: "gemini",
  VERTEX: "vertex",
  QWEN: "qwen", // 通义千问（阿里百炼）——协议完全 OpenAI 兼容，内部走 OPENAI 同一套逻辑，
                // 只是预设好 base_url，用户填 key + 模型名（如 qwen3.5-plus-2026-04-20）即可。
};

// 各类 LLM 调用的输出 token 上限（max_tokens）。这些原来散在代码里写死，
// 现在集中成命名项、全部可在设置里调，范围 0–100000。默认值按"够用又不
// 被思考模型的思考 token 吃穿正文"来定——原来的 120/200/500 这种小值在
// 带思考的模型（如 gemini-3/Gemini2.5）上会被思考吃光额度、正文半句就撞
// length 上限，故默认调大。想省钱可自行调小；想彻底不担心截断可拉到 100000。
export const CALL_TOKEN_LIMIT_MAX = 100000;

export const DEFAULT_CALL_TOKEN_LIMITS = {
  narratorWhisper: 6000, // 私聊旁白（MudRPG talkToNarrator）。原写死 600，是上一轮
                         // 「9处写死抽成配置」漏网的第 10 处；带思考的模型下思考 token
                         // 与正文共用额度，600 被吃穿后正文半句就撞 length 截断。
  pigeonReply:    3000,  // 飞鸽回信书信体（MudRPG 飞鸽回信）
  inspect:        4000,  // 查看物品/武学介绍（MudRPG inspect 缓存）
  persuasion:     2000,  // 说服台词（persuasion.js）
  extraction:     2000,  // 结构化小调用（记忆召回/前哨听意等）
  knowledge:      2000,  // 事实抽取（knowledge.js）
  daySummary:     2000,  // 日总结（大纸条）后台归纳（memory/daySummary.js）
  direction:       200,  // 方位单字判定（qucuoMap.js，本只答一个字，默认给小但可调大）
  connectionTest:  200,  // 连接测试 ping（apiConfig/debugConsole，思考模型下 50 会返空，故默认给 200）
  prep:           3000,  // world.prep 休整期后台备料（WO-24B，主模型低档思考）
};

// Anthropic 官方没有公开的模型列表接口，返回一份已知模型的静态清单
export const ANTHROPIC_KNOWN_MODELS = [
  "claude-opus-4-8", "claude-sonnet-5", "claude-haiku-4-5-20251001", "claude-fable-5",
];
