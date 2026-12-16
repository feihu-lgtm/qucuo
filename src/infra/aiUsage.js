// 调用用量账：每一次真正发出去的模型请求记一笔，主界面右下角的调用球读它。
// 记在 observeAi 这一层（所有模型请求的唯一包装）：结果作废的调用也照记——请求已经发出去了，
// 按次计额度的渠道照样扣次数。与 aiGenLog 的分工：aiGenLog 记「生成了什么」（随存档导出），
// 这里只记「发了几次、花了多少 token」。
// 「今天」按谷歌额度日算：太平洋时间零点换日（北京时间约下午四点），与 AI Studio / PG 的额度重置对齐。
// 按日汇总存在本地（只留最近 7 天的几个数字，体积可忽略）；逐条明细只留在内存里最近 80 条。
import { normalizeGeminiModelId } from "./providers.js";

const STORAGE_KEY = "qucuo_ai_usage_v1";
const RECENT_MAX = 80;
const KEEP_DAYS = 7;

const quotaDayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit",
});

export function quotaDayKey(ts = Date.now()) {
  return quotaDayFormat.format(new Date(ts));
}

export function emptyUsageTotals() {
  return { calls: 0, main: 0, small: 0, other: 0, background: 0, failed: 0, tokensIn: 0, tokensOut: 0, reasoning: 0 };
}

const num = (v) => (Number.isFinite(Number(v)) && v !== null && v !== "" ? Number(v) : null);

// 各家 usage 字段归一：OpenAI 兼容 / Anthropic / Gemini 原生
export function usageTokens(usage) {
  const u = usage || {};
  return {
    input: num(u.prompt_tokens ?? u.input_tokens ?? u.promptTokenCount),
    output: num(u.completion_tokens ?? u.output_tokens ?? u.candidatesTokenCount),
    reasoning: num(u.completion_tokens_details?.reasoning_tokens ?? u.thoughtsTokenCount),
  };
}

// 按模型归账的键：同一个 Gemini 型号挂不同渠道前缀（pg-、假流式-…）算同一个，PG 额度也是按型号算的
export function usageModelKey(model) {
  const raw = String(model || "").trim();
  return raw ? normalizeGeminiModelId(raw) : "未知型号";
}

function addModel(models, entry) {
  const key = usageModelKey(entry.model);
  const m = { calls: 0, failed: 0, tokensIn: 0, tokensOut: 0, ...(models?.[key] || {}) };
  m.calls += 1;
  if (!entry.ok) m.failed += 1;
  m.tokensIn += entry.tokensIn || 0;
  m.tokensOut += entry.tokensOut || 0;
  return { ...(models || {}), [key]: m };
}

function addTo(totals, entry) {
  const t = { ...emptyUsageTotals(), ...totals };
  t.models = addModel(totals?.models, entry);
  if (entry.type) t.types = { ...(totals?.types || {}), [entry.type]: ((totals?.types || {})[entry.type] || 0) + 1 };
  t.calls += 1;
  t[entry.channel] = (t[entry.channel] || 0) + 1;
  if (entry.background) t.background += 1;
  if (!entry.ok) t.failed += 1;
  t.tokensIn += entry.tokensIn || 0;
  t.tokensOut += entry.tokensOut || 0;
  t.reasoning += entry.reasoning || 0;
  return t;
}

function storage() {
  try { return typeof localStorage !== "undefined" ? localStorage : null; } catch { return null; }
}

function loadDays() {
  try {
    const raw = storage()?.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed.days === "object" && parsed.days ? parsed.days : {};
  } catch {
    return {};
  }
}

function saveDays(days) {
  try { storage()?.setItem(STORAGE_KEY, JSON.stringify({ days })); } catch { /* 存不进去只丢跨刷新的累计，不影响游戏 */ }
}

let days = loadDays();
let session = emptyUsageTotals();
let recent = [];
let inflight = 0;
let seq = 0;
let snapshot = null;
const listeners = new Set();

function publish() {
  snapshot = { days, session, recent, inflight };
  for (const fn of [...listeners]) {
    try { fn(); } catch { /* 订阅方出错不影响记账 */ }
  }
}
publish();

export function subscribeAiUsage(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getAiUsageSnapshot() {
  return snapshot;
}

export function todayUsage(snap = snapshot, now = Date.now()) {
  return { ...emptyUsageTotals(), models: {}, types: {}, ...(snap?.days?.[quotaDayKey(now)] || {}) };
}

// 近 7 个额度日里每个型号的累计（本地只留 7 天）
export function weekModelTotals(snap = snapshot) {
  const out = {};
  for (const day of Object.values(snap?.days || {})) {
    for (const [key, m] of Object.entries(day?.models || {})) {
      const acc = out[key] || { calls: 0, failed: 0, tokensIn: 0, tokensOut: 0 };
      out[key] = { calls: acc.calls + (m.calls || 0), failed: acc.failed + (m.failed || 0), tokensIn: acc.tokensIn + (m.tokensIn || 0), tokensOut: acc.tokensOut + (m.tokensOut || 0) };
    }
  }
  return out;
}

export function beginAiUsage() {
  inflight += 1;
  publish();
  let ended = false;
  return () => {
    if (ended) return;
    ended = true;
    inflight = Math.max(0, inflight - 1);
    publish();
  };
}

// entry: { label, type, channel: "main" | "small" | "other", background, model, usage, ms, ok, error, ts }
export function recordAiUsage(entry = {}) {
  const ts = Number.isFinite(entry.ts) ? entry.ts : Date.now();
  const tokens = usageTokens(entry.usage);
  const row = {
    id: `u${ts.toString(36)}_${(seq = (seq + 1) % 1e6).toString(36)}`,
    ts,
    label: String(entry.label || "AI 调用"),
    ...(entry.type ? { type: String(entry.type) } : {}),
    channel: ["main", "small", "other"].includes(entry.channel) ? entry.channel : "main",
    background: !!entry.background,
    model: String(entry.model || ""),
    tokensIn: tokens.input,
    tokensOut: tokens.output,
    reasoning: tokens.reasoning,
    ms: Number.isFinite(entry.ms) ? entry.ms : null,
    ok: entry.ok !== false,
    ...(entry.ok === false && entry.error ? { error: String(entry.error).slice(0, 200) } : {}),
  };
  recent = [row, ...recent].slice(0, RECENT_MAX);
  session = addTo(session, row);
  const key = quotaDayKey(ts);
  const nextDays = { ...days, [key]: addTo(days[key], row) };
  days = Object.fromEntries(Object.entries(nextDays).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, KEEP_DAYS));
  saveDays(days);
  publish();
  return row;
}

export function resetAiUsageForTest() {
  days = {};
  session = emptyUsageTotals();
  recent = [];
  inflight = 0;
  try { storage()?.removeItem(STORAGE_KEY); } catch { /* 测试环境无存储时忽略 */ }
  publish();
}
