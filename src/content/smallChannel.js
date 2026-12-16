// 小模型渠道：结构化小调用（听意、赔罪仲裁、行动识别、回合记账、心账、事实摘要、盛事风声等）
// 可以走一条与主叙事分开的渠道——大模型写正文，免费小模型做判断题。
// 开放智谱 GLM、OpenRouter、英伟达 NIM、自定义 OpenAI 兼容，以及各家编程套餐，均走 OpenAI 兼容协议。
// 密钥、自定义地址与模型名都由玩家自己填，代码里不带任何默认值；任一必填项缺失就整条不生效，所有小调用沿用主配置。
// 纯数据与纯函数（各层都可引用）；三家预设地址与 src/infra/providers.js 由测试锁同步。
export const SMALL_CHANNEL_ENDPOINTS = Object.freeze({
  zhipu: "https://open.bigmodel.cn/api/paas/v4/chat/completions",
  openrouter: "https://openrouter.ai/api/v1/chat/completions",
  nvidia: "https://integrate.api.nvidia.com/v1/chat/completions",
});

// 编程套餐（包月订阅）也能当小模型渠道：判断题按次扣套餐额度，不另花钱。预设地址与 src/infra/providers.js 由测试锁同步。
// 套餐有的分地区（z.ai、海外、新加坡……）、有的以套餐页面显示为准，所以玩家在小模型卡里改过地址就用玩家的。
export const SMALL_CHANNEL_PLAN_ENDPOINTS = Object.freeze({
  "volc-coding": "https://ark.cn-beijing.volces.com/api/coding/v3/chat/completions",
  "volc-agent": "https://ark.cn-beijing.volces.com/api/plan/v3/chat/completions",
  "zhipu-coding": "https://open.bigmodel.cn/api/coding/paas/v4/chat/completions",
  "bailian-coding": "https://coding.dashscope.aliyuncs.com/v1/chat/completions",
  "bailian-tokenplan": "https://token-plan.cn-beijing.maas.aliyuncs.com/compatible-mode/v1/chat/completions",
  "kimi-code": "https://api.kimi.com/coding/v1/chat/completions",
  "minimax-tokenplan": "https://api.minimaxi.com/v1/chat/completions",
  "tencent-coding": "https://api.lkeap.cloud.tencent.com/coding/v3/chat/completions",
  "qianfan-coding": "https://qianfan.baidubce.com/v2/coding/chat/completions",
  "xfyun-coding": "https://maas-coding-api.cn-huabei-1.xf-yun.com/v2/chat/completions",
  "stepfun-plan": "https://api.stepfun.com/step_plan/v1/chat/completions",
  "mimo-tokenplan": "https://token-plan-cn.xiaomimimo.com/v1/chat/completions",
});

export function isSmallChannelPlan(provider) {
  return Object.prototype.hasOwnProperty.call(SMALL_CHANNEL_PLAN_ENDPOINTS, provider);
}

// 预制的免费小模型名，只是一键填进「模型名」的候选，不是默认值：玩家不点就不生效，密钥照旧自己填。
// 2026 年 12 月按各家公开页面整理（OpenRouter 免费合集、智谱免费模型），免费名单变得快，
// 设置里「检测可用模型」会现拉一份；英伟达 NIM 的模型 ID 以 build.nvidia.com 为准，这里不预填。
export const SMALL_CHANNEL_FREE_MODELS = Object.freeze({
  zhipu: Object.freeze(["glm-4.7-flash", "glm-4-flash-250414", "glm-4-flash"]),
  openrouter: Object.freeze([
    "openrouter/free",
    "nvidia/nemotron-3.5-lightning:free",
    "baidu/ernie-5.5-flash-preview:free",
    "inclusionai/ling-3.2-flash:free",
  ]),
  nvidia: Object.freeze([]),
  custom: Object.freeze([]),
});

// 「检测可用模型」拉回的列表：OpenRouter 只留免费的（:free 结尾，外加自动挑免费的 openrouter/free），其余渠道原样。
export function freeModelsFrom(provider, list) {
  const ids = [...new Set((list || []).map((id) => String(id || "").trim()).filter(Boolean))];
  if (provider !== "openrouter") return ids;
  const free = ids.filter((id) => id.endsWith(":free"));
  return ["openrouter/free", ...free.filter((id) => id !== "openrouter/free")];
}

export const SMALL_CHANNEL_PROVIDERS = Object.freeze([
  ...Object.keys(SMALL_CHANNEL_ENDPOINTS),
  "custom",
  ...Object.keys(SMALL_CHANNEL_PLAN_ENDPOINTS),
]);

const NON_OPENAI_CFG_FIELDS = Object.freeze([
  "vertexProject",
  "vertexLocation",
  "vertexModel",
  "qwenMaxTokens",
  "thinkingBudget",
  "topK",
]);

const EMPTY_SMALL_FIELDS = Object.freeze({
  endpoint: "",
  apiKey: "",
  model: "",
  corsProxy: "",
});

function readDraftFields(ch = {}) {
  return {
    endpoint: String(ch?.endpoint || ""),
    apiKey: String(ch?.apiKey || ""),
    model: String(ch?.model || ""),
    corsProxy: String(ch?.corsProxy || ""),
  };
}

// 自定义 OpenAI 兼容地址规整：支持完整 /chat/completions 地址，也兼容填到 /v1、/v3 这类版本号为止自动补 /chat/completions；
// 其余非标准路径保持原样，避免误补出 404（发请求时传输层还会按 providers 的 smart 档认一遍各家官方 Base URL）。
export function normalizeSmallChannelEndpoint(raw) {
  const url = String(raw || "").trim().replace(/\/+$/, "");
  if (!url) return "";
  if (url.endsWith("/chat/completions")) return url;
  if (/\/v\d+$/.test(url)) return `${url}/chat/completions`;
  return url;
}

function channelEndpoint(provider, raw) {
  if (provider === "custom") return normalizeSmallChannelEndpoint(raw);
  if (isSmallChannelPlan(provider)) return normalizeSmallChannelEndpoint(raw) || SMALL_CHANNEL_PLAN_ENDPOINTS[provider];
  return SMALL_CHANNEL_ENDPOINTS[provider] || "";
}

export function smallChannelOf(apiCfg) {
  const ch = apiCfg?.smallChannel || {};
  const provider = SMALL_CHANNEL_PROVIDERS.includes(ch.provider) ? ch.provider : "";
  const endpoint = channelEndpoint(provider, ch.endpoint);
  return {
    provider,
    endpoint,
    apiKey: String(ch.apiKey || "").trim(),
    model: String(ch.model || "").trim(),
    corsProxy: String(ch.corsProxy || "").trim(),
  };
}

export function smallChannelReady(apiCfg) {
  const ch = smallChannelOf(apiCfg);
  return Boolean(ch.provider && ch.endpoint && ch.apiKey && ch.model);
}

// 切换小模型渠道时按渠道分存草稿并加载目标渠道草稿，避免旧渠道的 Key/Model 误打到新渠道。
export function switchSmallChannelProvider(smallChannel, nextProvider) {
  const cur = smallChannel || {};
  const curProvider = SMALL_CHANNEL_PROVIDERS.includes(cur.provider) ? cur.provider : "";
  const target = SMALL_CHANNEL_PROVIDERS.includes(nextProvider) ? nextProvider : "";
  if (curProvider === target) return cur;
  const drafts = { ...(cur.drafts || {}) };
  if (curProvider) drafts[curProvider] = readDraftFields(cur);
  const nextFields = target ? readDraftFields(drafts[target]) : { ...EMPTY_SMALL_FIELDS };
  // 其余键（各模型的思考档等）原样带着走，切渠道只换「当前用哪一份」。
  return {
    ...cur,
    provider: target,
    ...nextFields,
    drafts,
  };
}

// 小模型思考档：按「渠道:模型」各记一份，缺省「自动」= 该模型允许的最低档（能关就关，关不掉的取最轻一档）。
export const SMALL_THINKING_CHOICES = Object.freeze(["auto", "low", "medium", "high"]);

export function smallThinkingKey(ch) {
  return `${ch?.provider || ""}:${String(ch?.model || "").trim()}`;
}

export function smallThinkingChoice(apiCfg) {
  const ch = smallChannelOf(apiCfg);
  const picked = apiCfg?.smallChannel?.thinkingByModel?.[smallThinkingKey(ch)];
  return SMALL_THINKING_CHOICES.includes(picked) ? picked : "auto";
}

export function setSmallThinkingChoice(smallChannel, choice) {
  const cur = smallChannel || {};
  const key = smallThinkingKey(smallChannelOf({ smallChannel: cur }));
  const map = { ...(cur.thinkingByModel || {}) };
  if (choice === "auto" || !SMALL_THINKING_CHOICES.includes(choice)) delete map[key];
  else map[key] = choice;
  return { ...cur, thinkingByModel: map };
}

// 各渠道「检测可用模型」的列表与逐个测试结果：{ [渠道]: { detected: string[] | null, tests: { [模型]: row } } }。
// 只存已有结论的行（通 / 不通），测试中的不落盘。
export function smallChannelProbesOf(apiCfg, provider) {
  const entry = apiCfg?.smallChannelProbes?.[provider] || {};
  return {
    detected: Array.isArray(entry.detected) ? entry.detected : null,
    tests: entry.tests && typeof entry.tests === "object" ? entry.tests : {},
  };
}

export function withSmallChannelProbes(probes, provider, update) {
  if (!provider) return probes || {};
  const cur = (probes || {})[provider] || {};
  const next = { ...cur, ...update };
  if (next.tests) {
    next.tests = Object.fromEntries(Object.entries(next.tests).filter(([, row]) => row && (row.state === "ok" || row.state === "fail")));
  }
  return { ...(probes || {}), [provider]: next };
}

// 把一次小调用的 cfg 换到小模型渠道：渠道、地址、密钥、模型整套替换，思考档取小模型自己那一份（缺省最低档），剥离非 OpenAI 专属字段；
// 主配置里的温度、token 上限等通用参数照旧。渠道没填全时原样返回。
export function applySmallChannel(cfg, apiCfg = cfg) {
  if (!smallChannelReady(apiCfg)) return cfg;
  const ch = smallChannelOf(apiCfg);
  const base = { ...(cfg || apiCfg || {}) };
  for (const field of NON_OPENAI_CFG_FIELDS) delete base[field];
  return {
    ...base,
    provider: ch.provider,
    apiType: "openai",
    endpoint: ch.endpoint,
    apiKey: ch.apiKey,
    model: ch.model,
    corsProxy: ch.corsProxy || apiCfg?.corsProxy || "",
    openaiAutoComplete: false,
    // 「自动」发 off，由 providers 按型号换成允许的最低档（智谱 5.3 起是 low）；玩家选了档位就按选的发。
    thinkingMode: (() => { const c = smallThinkingChoice(apiCfg); return c === "auto" ? "off" : c; })(),
    smallChannelApplied: true,
  };
}
