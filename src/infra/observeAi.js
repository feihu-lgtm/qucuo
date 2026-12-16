import { turnMonitor } from "./turnMonitor.js";
import { getApiModel } from "./apiModel.js";
import { scrubCredentialPatterns } from "./textRedaction.js";
import { normalizeCacheUsage, prefixFingerprint, staticPrefixText } from "./promptCache.js";
import { beginAiUsage, recordAiUsage } from "./aiUsage.js";

export const observed = Symbol("observed-ai");

export async function observeAi(messages, opts, request) {
  if (opts[observed]) return request(opts.onChunk);
  const { cfg = {}, modelOptions = {} } = opts;
  const startedAt = Date.now();
  const call = turnMonitor.beginAi(opts.turn, {
    apiType: cfg.apiType,
    model: opts.model || getApiModel(cfg),
    callLabel: opts.callLabel || modelOptions.callLabel || "AI 调用",
    systemPrompt: opts.systemPrompt,
    userMessages: messages,
    recall: opts.recallInfo,
    intent: opts.intent,
    maxTokens: modelOptions.maxTokens ?? opts.maxTokens ?? cfg.maxTokens,
    temperature: modelOptions.temperature ?? opts.temperature ?? cfg.temperature,
    streamed: !!opts.stream,
  });
  const endInflight = beginAiUsage();
  // 用量账：主模型 / 小模型渠道 / 其他（记忆向量、召回精排这类不带对话配置的请求）
  const usageBase = () => ({
    label: `${opts.callLabel || modelOptions.callLabel || "AI 调用"}${modelOptions.fallbackOf != null ? "·兜底" : ""}`,
    type: modelOptions.callType || opts.callType || "",
    // 主钥匙记「主」；小钥匙与自添钥匙都记「小」（按型号的明细里分得清是哪个型号）
    channel: !cfg.apiType ? "other" : ((cfg.smallChannelApplied || (cfg.keyId && cfg.keyId !== "main")) ? "small" : "main"),
    background: !!call.background,
    model: opts.model || getApiModel(cfg),
    ms: Date.now() - startedAt,
  });
  try {
    const result = await request((...args) => {
      call.chunk();
      opts.onChunk?.(...args);
    });
    // 各家缓存命中字段统一归一化为 cachedTokens：OpenAI cached_tokens /
    // Anthropic cache_read_input_tokens / Gemini cachedContentTokenCount，
    // 随 usage 一起写入流水线诊断日志，供 TraceViewer 观察前缀缓存命中率。
    const usage = result.usage;
    // W-FIX3：补 OpenAI 兼容中转常见变体——顶层 usage.cached_tokens 与
    // usage.prompt_cache_hit_tokens（部分中转不走 prompt_tokens_details 嵌套），
    // 排查 cachedTokens 全零是字段名差异还是前缀不足 1024 tokens。
    // CACHE-2：归一读命中 cachedTokens、写入 cacheWriteTokens（Anthropic cache_creation）与输入总量，
    // 外加系统前缀指纹 prefixHash——回合间指纹不变、命中数却掉零，就是前缀之外的断点出了问题。
    const { cachedTokens, cacheWriteTokens, promptTokens } = normalizeCacheUsage(usage);
    const prefixHash = prefixFingerprint(staticPrefixText(opts.systemPrompt));
    // A1：dev 下短调用（disableThinking→reasoning_effort minimal）思考 token 超 200
    // 说明中转/端点吞了思考档参数——警告进 turnMonitor 全流程日志（TraceViewer 可见），
    // 只记模型与调用 id，不记正文/密钥。
    const reasoningTokens = usage?.completion_tokens_details?.reasoning_tokens ?? usage?.thoughtsTokenCount;
    if (import.meta.env?.DEV && modelOptions.disableThinking && Number(reasoningTokens) > 200) {
      call.warn(`短调用 reasoning_tokens=${reasoningTokens} 超 200——中转可能吞了 reasoning_effort`, {
        model: opts.model || getApiModel(cfg),
        callId: result.raw?.id || "n/a",
        reasoningTokens,
      });
    }
    call.end({ success: true, response: result.text, finishReason: result.finishReason, usage, cachedTokens, cacheWriteTokens, promptTokens, prefixHash });
    recordAiUsage({ ...usageBase(), usage, ok: true });
    return result;
  } catch (error) {
    const message = scrubCredentialPatterns(String(error?.message || error));
    call.end({ success: false, error: message, httpStatus: error?.httpStatus });
    recordAiUsage({ ...usageBase(), ok: false, error: message });
    throw error;
  } finally {
    endInflight();
  }
}
