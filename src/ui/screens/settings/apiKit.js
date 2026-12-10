// API 配置界面的唯一 infra 出入口：设置面板 API tab 与开局接通说书人（ApiSetupStep）共用。
// 界面层只从这里拿配置读写、连接测试与服务商表，不再各自直连 infra/apiConfig.js。
import { classifyError } from "../../../utils/apiErrors.js";
import { getApiModel } from "../../../content/apiModel.js";
import {
  API_TYPES, CALL_TOKEN_LIMIT_MAX, DEFAULT_CALL_TOKEN_LIMITS, DEFAULT_INTENT_BUDGETS, PROVIDERS,
  deleteConfigProfile, exportConfigProfiles, hasApiCredentials, importConfigProfiles, importVertexCredential,
  isDefaultEndpoint, listConfigProfiles, listModels, loadConfigProfile, migrateProvider, providerApiType,
  saveConfigProfile, testConnection, wordCountToMaxTokens,
} from "../../../infra/apiConfig.js";

export {
  API_TYPES, CALL_TOKEN_LIMIT_MAX, DEFAULT_CALL_TOKEN_LIMITS, DEFAULT_INTENT_BUDGETS, PROVIDERS,
  deleteConfigProfile, exportConfigProfiles, getApiModel, hasApiCredentials, importConfigProfiles, importVertexCredential,
  isDefaultEndpoint, listConfigProfiles, listModels, loadConfigProfile, migrateProvider, providerApiType,
  saveConfigProfile, testConnection, wordCountToMaxTokens,
};

// 连接测试：发一次最小请求，成败都折成一行玩家能看懂的话（失败带错误码、原因与修法）。
export async function probeConnection(cfg, { test = testConnection, now = Date.now } = {}) {
  const startedAt = now();
  try {
    await test(cfg);
    return { ok: true, model: getApiModel(cfg), ms: now() - startedAt };
  } catch (error) {
    const { connection } = classifyError(error, { connection: true, apiKey: cfg.apiKey });
    return { ok: false, code: connection.code, cause: connection.cause, fix: connection.fix };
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
