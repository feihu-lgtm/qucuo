// API 配置的「各记各的」：主模型每家服务商一份 Key / 地址 / 模型，每个模型一份思考档位。
// 切换只是换「当前用哪一份」，切走时把当前这份存进槽位，切回来原样取出；别的设置一律不动。
// 纯数据与纯函数，设置页与开局接通说书人共用；服务商默认值（地址、预设模型）由调用方传入，本层不连 infra。
import { getApiModel } from "./apiModel.js";

const SLOT_FIELDS = Object.freeze(["apiKey", "endpoint", "model", "openaiAutoComplete"]);

export function thinkingKey(cfg) {
  return `${cfg?.provider || "custom"}:${String(getApiModel(cfg || {}) || "").trim()}`;
}

// 把 cfg 当前的思考档位记到它当前的「服务商:模型」名下，返回新表（不改原表）。
export function recordThinkingForModel(cfg, map = cfg?.thinkingByModel) {
  return {
    ...(map && typeof map === "object" ? map : {}),
    [thinkingKey(cfg)]: { mode: cfg?.thinkingMode || "off", budget: Number(cfg?.thinkingBudget ?? 1024) },
  };
}

function slotOf(cfg) {
  return Object.fromEntries(SLOT_FIELDS.map((f) => [f, f === "openaiAutoComplete" ? !!cfg?.[f] : String(cfg?.[f] ?? "")]));
}

// 主模型换服务商：当前这家整份存进 providerSlots，再取出目标那家；目标从没配过时，
// Key 留空（绝不沿用上一家的 Key）、地址取它的默认地址、模型在它的预设清单里就留着，否则取清单第一项。
export function switchMainProvider(cfg, nextId, { endpoint = "", models = [], apiType } = {}) {
  const curId = cfg?.provider || "";
  if (!nextId || nextId === curId) return {};
  const providerSlots = { ...(cfg?.providerSlots || {}) };
  if (curId) providerSlots[curId] = slotOf(cfg);
  const saved = providerSlots[nextId];
  const base = { provider: nextId, ...(apiType ? { apiType } : {}), providerSlots };
  if (saved) return { ...base, ...slotOf(saved) };
  const keepModel = !models.length || models.includes(cfg?.model);
  return {
    ...base,
    apiKey: "",
    endpoint,
    model: keepModel ? String(cfg?.model ?? "") : models[0],
    openaiAutoComplete: false,
  };
}

// 主模型设置的统一写入口：改了思考档就记到当前模型名下；换了服务商或模型，
// 目标模型记过档位就取回它自己的，没记过就沿用当前档位（边打字边改模型名时不会来回跳）。
export function applyMainPatch(cfg, fields) {
  const next = { ...(cfg || {}), ...(fields || {}) };
  const out = { ...(fields || {}) };
  if ("thinkingMode" in out || "thinkingBudget" in out) {
    out.thinkingByModel = recordThinkingForModel(next, cfg?.thinkingByModel);
    return out;
  }
  if (thinkingKey(next) === thinkingKey(cfg)) return out;
  const entry = (cfg?.thinkingByModel || {})[thinkingKey(next)];
  if (entry && typeof entry === "object") {
    out.thinkingMode = entry.mode || "off";
    if (entry.budget != null) out.thinkingBudget = Number(entry.budget);
  }
  return out;
}
