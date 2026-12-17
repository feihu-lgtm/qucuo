// 钥匙匣：玩家存的全部接口。主钥匙就是原来的主模型配置、小钥匙就是原来的小模型渠道，
// 外加任意多把自己添的钥匙（cfg.keyring）。调用分派按钥匙 id 取用：
//   "main" → 主配置原样；"small" → 小模型渠道（没配全时由主钥匙兼任）；其余 → keyring 里那一把（缺了也回落主钥匙）。
// 纯数据与纯函数，各层可引用；apiType 由界面在添钥匙时按服务商写好，这里不查服务商表。
import {
  applySmallChannel, smallChannelOf, smallChannelProbesOf, smallChannelReady, SMALL_CHANNEL_FREE_MODELS,
} from "./smallChannel.js";
import { getApiModel } from "./apiModel.js";

export const MAIN_KEY = "main";
export const SMALL_KEY = "small";

// 换到别的钥匙时要剥掉的、只属于主配置那家服务商的字段
const MAIN_ONLY_FIELDS = Object.freeze(["vertexProject", "vertexLocation", "vertexModel", "qwenMaxTokens"]);

export function extraKeys(cfg) {
  return Array.isArray(cfg?.keyring) ? cfg.keyring.filter((k) => k && k.id && k.id !== MAIN_KEY && k.id !== SMALL_KEY) : [];
}

export function keyReady(key) {
  return Boolean(key && key.provider && key.apiType && (key.endpoint || key.provider !== "custom") && key.apiKey);
}

function smallLibrary(cfg, provider) {
  if (!provider) return { models: [], tested: [] };
  const probes = smallChannelProbesOf(cfg, provider);
  const models = [...new Set([...(SMALL_CHANNEL_FREE_MODELS[provider] || []), ...(probes.detected || [])])];
  const tested = Object.entries(probes.tests || {}).filter(([, row]) => row?.state === "ok").map(([model]) => model);
  return { models, tested };
}

// 分派面板与钥匙匣列出的全部钥匙（主、小在前）
export function keyringOf(cfg) {
  const small = smallChannelOf(cfg);
  return [
    { id: MAIN_KEY, name: "主钥匙", builtin: true, ready: Boolean(cfg?.apiKey || cfg?.provider === "vertex"), model: getApiModel(cfg) || "", models: Array.isArray(cfg?.knownModels) ? cfg.knownModels : [] },
    // 小钥匙的型号库：小模型卡里预制的候选 + 「检测可用模型」拉回的全部；tested 是「逐个测」测通了的
    { id: SMALL_KEY, name: "小钥匙", builtin: true, ready: smallChannelReady(cfg), model: small.model || "", ...smallLibrary(cfg, small.provider) },
    ...extraKeys(cfg).map((k) => ({ ...k, name: k.name || "未命名钥匙", ready: keyReady(k), models: Array.isArray(k.models) ? k.models : [] })),
  ];
}

export function newKeyId(cfg) {
  const used = new Set(extraKeys(cfg).map((k) => k.id));
  let n = used.size + 1;
  while (used.has(`k${n}`)) n += 1;
  return `k${n}`;
}

export function upsertKey(cfg, key) {
  const list = extraKeys(cfg);
  const i = list.findIndex((k) => k.id === key.id);
  return i >= 0 ? list.map((k, j) => (j === i ? { ...k, ...key } : k)) : [...list, key];
}

export function removeKey(cfg, id) {
  return extraKeys(cfg).filter((k) => k.id !== id);
}

// 按钥匙 id 取这次调用要用的配置。base = 这次调用原本的配置（多数就是主配置）。
export function keyCfg(apiCfg, keyId, base = apiCfg) {
  const root = base || apiCfg;
  if (!keyId || keyId === MAIN_KEY) return root;
  if (keyId === SMALL_KEY) return applySmallChannel(root, apiCfg);
  const key = extraKeys(apiCfg).find((k) => k.id === keyId);
  if (!keyReady(key)) return root;
  const next = { ...(root || {}) };
  for (const field of MAIN_ONLY_FIELDS) delete next[field];
  return {
    ...next,
    provider: key.provider,
    apiType: key.apiType,
    endpoint: key.endpoint || "",
    apiKey: key.apiKey,
    model: key.model || "",
    openaiAutoComplete: !!key.openaiAutoComplete,
    corsProxy: key.corsProxy || apiCfg?.corsProxy || "",
    keyId: key.id,
  };
}
