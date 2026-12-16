// API 配置界面的唯一 infra 出入口：设置面板 API tab 与开局接通说书人（ApiSetupStep）共用。
// 界面层只从这里拿配置读写、连接测试与服务商表，不再各自直连 infra/apiConfig.js。
import { classifyError, failureNotice } from "../../../utils/apiErrors.js";
import { getApiModel } from "../../../content/apiModel.js";
import {
  API_TYPES, CALL_TOKEN_LIMIT_MAX, DEFAULT_CALL_TOKEN_LIMITS, DEFAULT_INTENT_BUDGETS, PROVIDERS,
  describeZhipuThinking, zhipuCanDisableThinking,
  deleteConfigProfile, exportConfigProfiles, hasApiCredentials, importConfigProfiles, importVertexCredential,
  isDefaultEndpoint, listConfigProfiles, listModels, loadConfigProfile, migrateProvider, orderedProviders, providerApiType,
  resolveOpenAIEndpoint, saveConfigProfile, testConnection, wordCountToMaxTokens,
  getAiUsageSnapshot, subscribeAiUsage, todayUsage, getAiGenRecords, subscribeAiGen,
} from "../../../infra/apiConfig.js";

export {
  API_TYPES, CALL_TOKEN_LIMIT_MAX, DEFAULT_CALL_TOKEN_LIMITS, DEFAULT_INTENT_BUDGETS, PROVIDERS,
  describeZhipuThinking, zhipuCanDisableThinking,
  deleteConfigProfile, exportConfigProfiles, getApiModel, hasApiCredentials, importConfigProfiles, importVertexCredential,
  isDefaultEndpoint, listConfigProfiles, listModels, loadConfigProfile, migrateProvider, orderedProviders, providerApiType,
  resolveOpenAIEndpoint, saveConfigProfile, testConnection, wordCountToMaxTokens,
  getAiUsageSnapshot, subscribeAiUsage, todayUsage, getAiGenRecords, subscribeAiGen,
};

// 服务商下拉分两组：按量计费的在前（顺序同 orderedProviders），编程套餐（包月订阅）单列一组。
// 两个下拉（主钥匙、自添钥匙）共用，免得套餐混在按量里认不出。
export function providerGroups(providers = PROVIDERS, filter = () => true) {
  const list = orderedProviders(providers).filter(filter);
  return [
    { id: "metered", label: "按量计费", items: list.filter((p) => !p.plan) },
    { id: "plan", label: "编程套餐（包月订阅）", items: list.filter((p) => p.plan) },
  ].filter((g) => g.items.length > 0);
}

export const PLAN_PROVIDER_IDS = Object.freeze(Object.values(PROVIDERS).filter((p) => p.plan).map((p) => p.id));

// 检测 / 测试失败的完整说明（标题、原因、可照做的几步），按服务商补针对性的话。
// providerId 缺省时从 cfg 推；小模型渠道传自己的 providerId / apiKey / corsProxy。
export function noticeFor(error, { cfg = {}, apiKey = cfg.apiKey, providerId = migrateProvider(cfg).provider, corsProxy = cfg.corsProxy } = {}) {
  const p = PROVIDERS[providerId];
  return failureNotice(error, {
    apiKey,
    provider: p ? { id: p.id, label: p.label, corsProxyRequired: !!p.corsProxyRequired, planKeyHint: p.planKeyHint || "", thinking: p.thinking } : null,
    proxied: Boolean(String(corsProxy || "").trim()),
  });
}

// 连接测试：发一次最小请求，成败都折成玩家能看懂的话——一行摘要（错误码、原因与修法）
// 之外，notice 给出完整说明供设置页展示。
export async function probeConnection(cfg, { test = testConnection, now = Date.now } = {}) {
  const startedAt = now();
  try {
    await test(cfg);
    return { ok: true, model: getApiModel(cfg), ms: now() - startedAt };
  } catch (error) {
    const { connection } = classifyError(error, { connection: true, apiKey: cfg.apiKey });
    return { ok: false, code: connection.code, cause: connection.cause, fix: connection.fix, notice: noticeFor(error, { cfg }) };
  }
}

// 换服务商时顺手换模型：旧模型名不在新服务商的清单里，就取新清单第一项，免得拿 Claude 的名字去问 DeepSeek。
// 清单为空（自定义、中转）或旧名本就在清单里时不动。
export function providerSwitchPatch(cfg, providerId) {
  const provider = PROVIDERS[providerId];
  const models = provider?.models || [];
  if (!models.length || models.includes(cfg.model)) return {};
  return { model: models[0] };
}
