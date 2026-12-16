import { getPromptDef } from "../../domain/rules/prompt/registry.js";
import { buildPrompt, estimatePromptTokens } from "../../domain/rules/prompt/buildPrompt.js";
import { validateJsonSchema } from "../../utils/schemaValidate.js";
import { recordIntakeMetric } from "./releaseMetrics.js";
import { resolveCallRoute, withModelOverride } from "../../content/callTypes.js";
import { keyCfg } from "../../content/keyring.js";
import { deferredInPerTurn, perTurnOnly } from "../../content/perTurn.js";
import { emitAiGeneration } from "./aiGenSink.js";

const THINKING_TAG_RE = /<think(?:ing)?\b[^>]*>[\s\S]*?<\/think(?:ing)?>|<think(?:ing)?\b[^>]*>[\s\S]*$/gi;

function resolveCallCfg(call, apiCfg, ctx) {
  const baseCfg = typeof call.cfg === "function" ? call.cfg(apiCfg, ctx) : apiCfg;
  if (call.tier === "flavor") {
    return { ...(baseCfg || {}), thinkingMode: "off" };
  }
  return baseCfg;
}

// 统一 AI 调用入口：拼装提示词（含 6 槽位与自定义总装）、解析 token 上限、流式与路由透传、执行校验与兜底。
// 每次调用结束都报给 AI 生成记录（aiGenSink）：所有文字生成都经这里（ratchet 禁止绕过 withAI 直调），
// 所以心账、书信、端详、正文……一条不漏。离线/未配 AI/结果已作废的不算一次生成，不报。
export async function withAI(callId, ctx = {}, opts = {}) {
  const startedAt = Date.now();
  const report = (res, error) => {
    if (!opts.ai || opts.apiCfg?.offline) return;
    if (res?.finishReason === "stale" || opts.isStale?.()) return;
    const meta = res?.promptMeta || error?.promptMeta;
    emitAiGeneration({
      callId,
      label: callLabelOf(callId, ctx, opts, res),
      ctx,
      ok: !error && res?.ok === true,
      text: res?.text || "",
      error: error ? (error?.message || String(error)) : (res?.ok ? "" : (res?.error?.message || "")),
      finishReason: res?.finishReason,
      usage: res?.usage,
      model: res?.raw?.model || opts.model || opts.apiCfg?.model || "",
      ms: Date.now() - startedAt,
      turnId: opts.turn?.id,
      // 提示词全文（与传输层实际发出的同一份），由记录器另存、只留最近 40 个回合
      ...(meta ? { prompt: { system: meta.system, messages: meta.messages } } : {}),
    });
  };
  let res;
  try {
    res = await runWithAI(callId, ctx, opts);
  } catch (error) {
    report(null, error);
    throw error;
  }
  report(res, null);
  return res;
}

// 分派只需要知道用途标签（说书润色通道按标签细分）；取不到就空着
function routeLabelOf(call, ctx, optCallLabel) {
  if (optCallLabel) return optCallLabel;
  try {
    return typeof call?.label === "function" ? call.label(ctx) : (call?.label || "");
  } catch {
    return "";
  }
}

function callLabelOf(callId, ctx, opts, res) {
  if (opts.callLabel) return opts.callLabel;
  if (res?.promptMeta?.callLabel) return res.promptMeta.callLabel;
  const call = getPromptDef("call", callId);
  try {
    return (typeof call?.label === "function" ? call.label(ctx) : call?.label) || callId;
  } catch {
    return callId;
  }
}

async function runWithAI(
  callId,
  ctx = {},
  {
    ai,
    apiCfg,
    overrides,
    isStale,
    stream,
    onChunk,
    model,
    recallInfo,
    intent,
    turn,
    temperature,
    maxTokens: optMaxTokens,
    callLabel: optCallLabel,
    modelOptions: optModelOptions,
    epoch = "default",
    throwOnError = true,
  } = {},
) {
  const call = getPromptDef("call", callId);
  if (!call) throw new Error(`Unknown call spec: ${callId}`);

  const built = typeof call.assemble === "function"
    ? call.assemble(ctx, { overrides })
    : buildPrompt(callId, ctx, { overrides });
  const defaultMax = typeof call.defaultMaxTokens === "function"
    ? call.defaultMaxTokens(ctx)
    : call.defaultMaxTokens;
  const resolvedCfg = built.cfg !== undefined ? built.cfg : resolveCallCfg(call, apiCfg, ctx);
  // 调用分派（content/callTypes + keyring）：按类别取钥匙（主钥匙 / 小钥匙 / 自添钥匙）、可指定型号、可设兜底；
  // 表外的调用沿用自己登记的 small 标记。钥匙没配全时回落主钥匙。
  const route = resolveCallRoute(callId, routeLabelOf(call, ctx, optCallLabel), call, apiCfg);
  const keyedCfg = route.key === "main" ? resolvedCfg : keyCfg(apiCfg, route.key, resolvedCfg || apiCfg);
  const cfg = route.model ? withModelOverride(keyedCfg || apiCfg, route.model) : keyedCfg;
  const fallbackCfg = route.fallback
    ? (route.fallback.model
      ? withModelOverride(keyCfg(apiCfg, route.fallback.key, resolvedCfg || apiCfg), route.fallback.model)
      : keyCfg(apiCfg, route.fallback.key, resolvedCfg || apiCfg))
    : null;
  const maxTokens = optMaxTokens
    ?? (call.tokenLimitKey ? apiCfg?.callTokenLimits?.[call.tokenLimitKey] : undefined)
    ?? built.maxTokens
    ?? defaultMax;
  const tokenEstimate = built.tokenEstimate ?? estimatePromptTokens(built.system, built.messages);
  const promptMeta = { ...built, maxTokens, tokenEstimate };

  const failOrFallback = (reason, { text = "", finishReason, error } = {}) => {
    if (call.offline) {
      return {
        ok: false,
        text,
        finishReason,
        data: call.offline(ctx, reason),
        ...(error ? { error } : {}),
        promptMeta,
      };
    }
    if (error && throwOnError) {
      // 抛出去的错带上这次的提示词：AI 生成记录要把报错那次发了什么也存下来
      if (typeof error === "object" && error && !error.promptMeta) {
        try { error.promptMeta = promptMeta; } catch { /* 冻结的错误对象不强求 */ }
      }
      throw error;
    }
    return {
      ok: false,
      text,
      finishReason,
      data: null,
      error: error || new Error(reason),
      promptMeta,
    };
  };

  const recordIntake = (outcome) => {
    if (callId === "turn.intake") recordIntakeMetric({ epoch, cfg: cfg || apiCfg, outcome });
  };

  if (!ai || apiCfg?.offline) {
    // offline/无 ai 是用户配置或环境状态，不是模型质量样本——不计入指标，
    // 否则 dev 离线调试会污染合格率分母。
    const err = new Error(!ai ? "AI port is required" : "offline_mode");
    return failOrFallback(err.message, { error: err });
  }
  if (isStale?.()) {
    return { ok: false, text: "", finishReason: "stale", data: null, promptMeta };
  }
  // 一回车一次：不按回车也会发的调用（地图预跑、端详、备料、日总结、主动来信、润色短句）不发，
  // 像离线一样安静退场——有离线兜底的用兜底，没有的返回空，不报错、不抛、不记用量。
  if (perTurnOnly(apiCfg) && deferredInPerTurn(callId, route.typeId)) {
    return { ok: false, text: "", finishReason: "deferred", data: call.offline ? call.offline(ctx, "deferred") : null, promptMeta };
  }

  try {
    const callLabel = optCallLabel ?? built.callLabel ?? (typeof call.label === "function" ? call.label(ctx) : call.label);
    const extraModelOptions = typeof call.modelOptions === "function" ? call.modelOptions(ctx) : call.modelOptions;
    // 原生结构化输出契约：call.schema 可为对象或 (ctx) => schema 函数，透传到传输层
    // （OpenAI 系挂 response_format、Gemini 挂 responseSchema、Anthropic 挂单工具强制）。
    const schema = call.schema
      ? (typeof call.schema === "function" ? call.schema(ctx) : call.schema)
      : undefined;
    const modelOptions = {
      ...(call.tier === "flavor" ? { disableThinking: true, thinkingBudget: 0 } : {}),
      ...(extraModelOptions || {}),
      ...(optModelOptions || {}),
      ...(maxTokens !== undefined ? { maxTokens } : {}),
      ...(callLabel !== undefined ? { callLabel } : {}),
      ...(route.typeId ? { callType: route.typeId } : {}),
      ...(schema ? { schema } : {}),
    };
    const effectiveStream = stream !== undefined ? stream : built.stream;
    const effectiveIntent = intent !== undefined ? intent : built.intent;
    const effectiveRecallInfo = recallInfo !== undefined ? recallInfo : built.recallInfo;
    const chatOpts = {
      ...(cfg !== undefined ? { cfg } : {}),
      systemPrompt: built.system,
      modelOptions,
      ...(effectiveStream !== undefined ? { stream: effectiveStream } : {}),
      ...(typeof onChunk === "function" ? { onChunk } : {}),
      ...(model !== undefined ? { model } : {}),
      ...(temperature !== undefined ? { temperature } : {}),
      ...(optMaxTokens !== undefined ? { maxTokens: optMaxTokens } : {}),
      ...(effectiveRecallInfo !== undefined ? { recallInfo: effectiveRecallInfo } : {}),
      ...(effectiveIntent !== undefined ? { intent: effectiveIntent } : {}),
      ...(turn !== undefined ? { turn } : {}),
    };
    // 兜底：主选这一次抛错（限额、报错、超时、连不上）就改用兜底再请一次，只换一次；
    // 流式已经吐出字的不换（换了会把半截正文重写一遍），结果已作废的不换。
    let streamed = false;
    if (fallbackCfg && typeof chatOpts.onChunk === "function") {
      const forward = chatOpts.onChunk;
      chatOpts.onChunk = (...args) => { streamed = true; return forward(...args); };
    }
    let res;
    try {
      res = await ai.chat(built.messages, chatOpts);
    } catch (primaryError) {
      if (!fallbackCfg || streamed || isStale?.()) throw primaryError;
      res = await ai.chat(built.messages, { ...chatOpts, cfg: fallbackCfg, modelOptions: { ...chatOpts.modelOptions, fallbackOf: primaryError?.message || "" } });
    }
    if (isStale?.()) {
      return { ok: false, text: "", finishReason: res?.finishReason, data: null, promptMeta };
    }
    const rawText = res?.text || "";
    const text = (call.tier === "flavor" || modelOptions.disableThinking) ? rawText.replace(THINKING_TAG_RE, "").trim() : rawText;
    const passthrough = {
      ...(res?.raw !== undefined ? { raw: res.raw } : {}),
      ...(res?.logprobs !== undefined ? { logprobs: res.logprobs } : {}),
      ...(res?.usage !== undefined ? { usage: res.usage } : {}),
    };
    // 原生结构化输出：挂了 schema 的调用收到响应后自动 JSON 解析并过校验，
    // 通过直接放 res.data；解析失败或不合规一律走原 failOrFallback（offline 兜底照常生效）。
    if (schema) {
      let parsed = null;
      try {
        parsed = JSON.parse(text);
      } catch {
        // 带上 raw/usage 透传：截断检测（finish_reason=length 藏在 raw.choices 里）依赖它，
        // schema 解析失败不能把这条诊断链弄丢。
        recordIntake("parseFailed");
        return { ...failOrFallback("schema_json_parse_failed", { text, finishReason: res?.finishReason }), ...passthrough };
      }
      // 有些中转会吞掉原生结构化输出，模型按自己的习惯起字段名（rumor/thought/itemName…）。
      // 调用可声明 normalize(parsed, ctx) 把常见别名归回 schema 口径，再过同一道校验；
      // normalize 抛错按原样校验，不额外放宽。
      if (typeof call.normalize === "function") {
        try {
          const normalized = call.normalize(parsed, ctx);
          if (normalized && typeof normalized === "object") parsed = normalized;
        } catch { /* 归一失败按原样校验 */ }
      }
      const verdict = validateJsonSchema(parsed, schema.schema || schema);
      if (!verdict.ok) {
        recordIntake("validateFailed");
        return { ...failOrFallback(`schema_validate_failed: ${verdict.reason}`, { text, finishReason: res?.finishReason }), ...passthrough };
      }
      recordIntake("schemaOk");
      return {
        ok: true,
        text,
        finishReason: res?.finishReason,
        data: parsed,
        promptMeta,
        ...passthrough,
      };
    }
    if (call.vet) {
      const vetted = call.vet(text, ctx);
      if (!vetted?.ok) {
        return failOrFallback(vetted?.reason || "vet_failed", { text, finishReason: res?.finishReason });
      }
      return {
        ok: true,
        text,
        finishReason: res?.finishReason,
        data: "value" in vetted ? vetted.value : text,
        promptMeta,
        ...passthrough,
      };
    }
    return {
      ok: true,
      text,
      finishReason: res?.finishReason,
      data: text,
      promptMeta,
      ...passthrough,
    };
  } catch (error) {
    recordIntake("otherFailed");
    return failOrFallback(error?.message || "ai_error", { error });
  }
}
