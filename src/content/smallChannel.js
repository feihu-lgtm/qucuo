// 小模型渠道：结构化小调用（听意、赔罪仲裁、行动识别、回合记账、心账、事实摘要、盛事风声等）
// 可以走一条与主叙事分开的渠道——大模型写正文，免费小模型做判断题。
// 只开放三家：智谱 GLM、OpenRouter、英伟达 NIM，三家都是 OpenAI 兼容协议。密钥与模型名都由玩家
// 自己填，代码里不带任何默认值；渠道、密钥、模型三样缺一就整条不生效，所有小调用沿用主配置。
// 纯数据与纯函数（各层都可引用）；三家地址与 src/infra/providers.js 由测试锁同步。
export const SMALL_CHANNEL_ENDPOINTS = Object.freeze({
  zhipu: "https://open.bigmodel.cn/api/paas/v4/chat/completions",
  openrouter: "https://openrouter.ai/api/v1/chat/completions",
  nvidia: "https://integrate.api.nvidia.com/v1/chat/completions",
});

export const SMALL_CHANNEL_PROVIDERS = Object.freeze(Object.keys(SMALL_CHANNEL_ENDPOINTS));

export function smallChannelOf(apiCfg) {
  const ch = apiCfg?.smallChannel || {};
  return {
    provider: SMALL_CHANNEL_PROVIDERS.includes(ch.provider) ? ch.provider : "",
    apiKey: String(ch.apiKey || "").trim(),
    model: String(ch.model || "").trim(),
    corsProxy: String(ch.corsProxy || "").trim(),
  };
}

export function smallChannelReady(apiCfg) {
  const ch = smallChannelOf(apiCfg);
  return Boolean(ch.provider && ch.apiKey && ch.model);
}

// 把一次小调用的 cfg 换到小模型渠道：渠道、地址、密钥、模型整套替换，关思考；
// 主配置里的温度、token 上限等其余参数照旧。渠道没填全时原样返回。
export function applySmallChannel(cfg, apiCfg = cfg) {
  if (!smallChannelReady(apiCfg)) return cfg;
  const ch = smallChannelOf(apiCfg);
  const base = cfg || apiCfg || {};
  return {
    ...base,
    provider: ch.provider,
    apiType: "openai",
    endpoint: SMALL_CHANNEL_ENDPOINTS[ch.provider],
    apiKey: ch.apiKey,
    model: ch.model,
    corsProxy: ch.corsProxy || apiCfg?.corsProxy || "",
    openaiAutoComplete: false,
    thinkingMode: "off",
    smallChannelApplied: true,
  };
}
