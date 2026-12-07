// CACHE-1~2 提示词缓存分段（纯函数）：
//   静态系统前缀 —— buildSysBase 的 sysBlocks，存档内不变，字节级冻结，厂商在其末尾打缓存断点；
//   历史锚段     —— 首条历史里 [前情提要] 那段（histWindow 按锚步冻结边界），第二个断点打在它末尾；
//   动态回合块   —— [近期前情]/[最近对话] 起、11 号位（房间、在场人物、声线、物件志……）与最新指令，不缓存。
// 住 infra 层（传输层只能依赖 infra）。这里只做「切段与指纹」，不发请求；Anthropic cache_control 落在 apiTransport.js，Gemini 2.5 起
// 走隐式前缀缓存（systemInstruction + contents 前缀字节一致即命中），命中数经 observeAi.js 归一透传。

export const HISTORY_ANCHOR_HEAD = "[前情提要]";
export const HISTORY_DYNAMIC_MARKERS = Object.freeze(["\n\n[近期前情]", "\n\n[最近对话]"]);

const textOf = (block) => (typeof block === "string" ? block : block?.content ?? block?.text ?? "");

// 系统前缀的规范文本：块与块之间用固定分隔，块的元数据（tavernBlock 等标签）不计入——与上线后的字节一致。
export function staticPrefixText(sysBlocks) {
  if (typeof sysBlocks === "string") return sysBlocks;
  return (Array.isArray(sysBlocks) ? sysBlocks : []).map(textOf).filter((t) => String(t).trim()).join("\n\n");
}

// FNV-1a 32 位 → 8 位十六进制：前缀指纹，回合间不变即说明前缀没被击穿（TraceViewer 可比对）。
export function prefixFingerprint(text) {
  let h = 0x811c9dc5;
  const s = String(text ?? "");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

// 首条历史消息切成「可缓存的锚段 + 动态尾段」；不是 [前情提要] 开头的返回 null。
export function splitHistoryAnchor(content) {
  if (typeof content !== "string" || !content.startsWith(HISTORY_ANCHOR_HEAD)) return null;
  const idx = HISTORY_DYNAMIC_MARKERS.map((m) => content.indexOf(m)).filter((i) => i > 0).sort((a, b) => a - b)[0];
  return idx > 0 ? { anchor: content.slice(0, idx), tail: content.slice(idx) } : { anchor: content, tail: "" };
}

// 各家用量里的缓存字段统一归一：读命中（cachedTokens）与写入（cacheWriteTokens）、输入总量（promptTokens）。
//   OpenAI / 兼容中转：prompt_tokens_details.cached_tokens、cached_tokens、prompt_cache_hit_tokens；
//   Anthropic：cache_read_input_tokens / cache_creation_input_tokens（input_tokens 不含缓存部分，总量要加回）；
//   Gemini（2.5 到最新）：usageMetadata.cachedContentTokenCount / promptTokenCount。
export function normalizeCacheUsage(usage) {
  const u = usage || {};
  const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const cachedTokens = num(u.prompt_tokens_details?.cached_tokens ?? u.cache_read_input_tokens ?? u.cachedContentTokenCount
    ?? u.cached_tokens ?? u.prompt_cache_hit_tokens);
  const cacheWriteTokens = num(u.cache_creation_input_tokens);
  const promptTokens = u.prompt_tokens != null ? num(u.prompt_tokens)
    : u.promptTokenCount != null ? num(u.promptTokenCount)
      : u.input_tokens != null ? num(u.input_tokens) + num(u.cache_read_input_tokens) + num(u.cache_creation_input_tokens) : 0;
  return { cachedTokens, cacheWriteTokens, promptTokens };
}

// 流式用量合并：后来的事件（如 Anthropic message_delta）缺字段或给 0 时，不得冲掉先到的缓存命中数。
export function mergeStreamUsage(prev, next) {
  if (!next) return prev;
  const out = { ...(prev || {}) };
  for (const [k, v] of Object.entries(next)) {
    if (v == null) continue;
    if (typeof v === "number" && typeof out[k] === "number") out[k] = Math.max(out[k], v);
    else out[k] = v;
  }
  return out;
}
