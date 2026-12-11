// 后台补写：系统事实行已落日志、玩家可以接着行动；这里在后台请 AI 写描写，
// 写完按 key 插回。不占回合、不进排队；AI 没配、失败、解析不出、或期间回滚，都只留事实行。

import { insertBackfill } from "../../domain/rules/log/backfill.js";
import { stampLogEntries } from "../../domain/rules/log/logTypes.js";

// ── WO-08 短答档首字等待 + 流式原位替换器 ──
// 三态：
//  1. 垫场：首字在 firstTokenBudgetMs 内未到 → 日志末尾插入带 fillKey 的占位行（渲染成正在生成的骨架）；
//  2. 替换：真实流式首字抵达 → 按 fillKey 找到占位行，原位替换为流式正文（后续 chunk 原地更新）；
//  3. 撤场：整次请求超时/报错/空响应且从未见过首字 → 占位行撤掉，交给报错行说明这一轮没成。
// 占位只是骨架，不写任何叙事：代码不预制对白与描写（原先会垫一句「某某抬眼看你」，
// 人名取自据点名册首位，常念出此地根本不在的人）。
// 与 WO-02 的 idle timeout 不等价：那只管传输层两帧之间的间隔，本包装器只管首字等待体验，
// 不动 invoke 内部任何超时语义。
export const FIRST_TOKEN_BUDGET_MS = 3500;

function resolveGameTime(gameTime) {
  const value = typeof gameTime === "function" ? gameTime() : gameTime;
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function preserveOrStampEntry(entry, existing, gameTime) {
  const stamped = stampLogEntries([entry], resolveGameTime(gameTime))[0];
  if (!existing) return stamped;
  const next = { ...stamped };
  if (typeof existing.turn === "number") next.turn = existing.turn;
  if (typeof existing.day === "number") next.day = existing.day;
  if (existing.realTs != null) next.realTs = existing.realTs;
  return next;
}

function upsertByKey(log, key, entry, gameTime) {
  const list = Array.isArray(log) ? log : [];
  const index = list.findIndex((e) => e?.fillKey === key);
  if (index < 0) return [...list, preserveOrStampEntry(entry, null, gameTime)];
  const copy = [...list];
  copy[index] = preserveOrStampEntry(entry, copy[index], gameTime);
  return copy;
}

export async function streamWithFirstTokenFallback({
  invoke, // async (onChunk) => ({ text, finishReason })，onChunk(delta, fullSoFar)
  setLog,
  isStale,
  key = newBackfillKey("ftf"),
  firstTokenBudgetMs = FIRST_TOKEN_BUDGET_MS,
  gameTime,
  placeholderImmediately = false,
} = {}) {
  if (typeof invoke !== "function" || typeof setLog !== "function") {
    throw new Error("streamWithFirstTokenFallback 需要 invoke 与 setLog");
  }
  const placeholderEntry = () => ({ t: "desc", text: "  ▌", fillKey: key, streaming: true, placeholder: true });
  const streamEntry = (full, done) => ({
    t: "desc",
    text: `  ${full}${done ? "" : " ▌"}`,
    fillKey: key,
    streaming: !done,
    ...(done ? { streamed: true } : {}),
  });

  if (placeholderImmediately) {
    setLog((log) => {
      if (isStale?.()) return log;
      if ((log || []).some((e) => e?.fillKey === key)) return log;
      return upsertByKey(log, key, placeholderEntry(), gameTime);
    });
  }

  let firstChunkSeen = false;
  let settled = false;
  let fallbackInserted = false;

  const timer = setTimeout(() => {
    if (firstChunkSeen || settled) return;
    fallbackInserted = true;
    setLog((log) => {
      if (isStale?.() || firstChunkSeen || settled) return log;
      // 已有同 key 行（预占位骨架、重入或竞态）就不重复插
      if ((log || []).some((e) => e?.fillKey === key)) return log;
      return upsertByKey(log, key, placeholderEntry(), gameTime);
    });
  }, firstTokenBudgetMs);

  const onChunk = (delta, fullSoFar) => {
    const full = typeof fullSoFar === "string" ? fullSoFar : String(delta ?? "");
    firstChunkSeen = true;
    setLog((log) => {
      if (isStale?.() || settled) return log;
      // 原位替换：过渡行/流式行都在 fillKey 位置原地改写，不打乱日志顺序
      return upsertByKey(log, key, streamEntry(full, false), gameTime);
    });
  };

  try {
    const res = await invoke(onChunk);
    settled = true;
    clearTimeout(timer);
    const finalText = typeof res?.text === "string" ? res.text : "";
    setLog((log) => {
      if (isStale?.()) return log;
      const hasKey = (log || []).some((e) => e?.fillKey === key);
      if (!hasKey) return log;
      if (finalText) {
        // 正常完赛：流式行转永久日志项
        return upsertByKey(log, key, streamEntry(finalText, true), gameTime);
      }
      if (firstChunkSeen) {
        // 有 chunk 但总文本为空：保留现有流式内容、只摘光标
        return upsertByKey(log, key, streamEntry("", true), gameTime);
      }
      // 空响应且从未见首字：占位只是等首字时垫场的，整行撤掉
      return dropByKey(log, key);
    });
    return {
      ok: true,
      text: finalText,
      finishReason: res?.finishReason,
      fallbackUsed: fallbackInserted,
      degraded: !finalText && !firstChunkSeen && fallbackInserted,
    };
  } catch (error) {
    settled = true;
    clearTimeout(timer);
    setLog((log) => {
      if (isStale?.()) return log;
      if (!(log || []).some((e) => e?.fillKey === key)) return log;
      if (fallbackInserted || !firstChunkSeen) {
        // 超时/报错且没见过首字：占位整行撤掉，只留报错行说明这一轮没成
        return dropByKey(log, key);
      }
      // 已见首字的半截流式：内容保留，但请求已终结——摘掉 streaming 旗与光标，
      // 否则这行永远挂着「▌」假装还在写。
      const index = (log || []).findIndex((e) => e?.fillKey === key);
      if (index < 0) return log;
      const row = log[index];
      if (!row.streaming) return log;
      const copy = [...log];
      copy[index] = { ...row, text: row.text.replace(/\s*▌\s*$/, ""), streaming: false, streamed: true, interrupted: true };
      return copy;
    });
    return {
      ok: false,
      text: "",
      error,
      fallbackUsed: fallbackInserted,
      degraded: fallbackInserted || !firstChunkSeen,
    };
  }
}

function dropByKey(log, key) {
  return (log || []).filter((e) => e?.fillKey !== key);
}

export function newBackfillKey(prefix = "fill") {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// 事实行之后有流式占位行（actCall / 私聊按下标改写它）时插行会把它挤错位，先等它写完。
// 只看事实行之后：更早的 streaming 行是存档里残留的死行，不会再被改写。
// 等满 maxTries 仍在流式就放弃、只留事实行：照插会挤错还活着的流式下标。
function streamingAfterFacts(log, key) {
  if (!Array.isArray(log)) return false;
  const start = log.findIndex((entry) => entry?.fillKey === key);
  return start >= 0 && log.slice(start).some((entry) => entry?.streaming);
}

// 等流式行写完再按 key 插回；等满仍在流式或已过期就放弃，返回 false。
export async function insertWhenIdle(key, lines, { setLog, isStale, retryMs = 500, maxTries = 1200 }) {
  for (let tries = 0; tries < maxTries; tries++) {
    if (isStale?.()) return false;
    let deferred = false;
    setLog((log) => {
      if (isStale?.()) return log;
      if (streamingAfterFacts(log, key)) { deferred = true; return log; }
      return insertBackfill(log, key, lines);
    });
    if (isStale?.()) return false;
    if (!deferred) return true;
    await wait(retryMs);
  }
  return false;
}

// ask(): Promise<string|null>；parse(text) → { [slot]: 描写 } | 数组 | null
export async function backfillInBackground(key, { ask, parse, setLog, canAsk = () => true, isStale, retryMs, maxTries }) {
  try {
    if (isStale?.() || !canAsk()) return false;
    const text = await ask();
    if (isStale?.()) return false;
    const lines = text ? parse(text) : null;
    if (!lines) return false;
    return await insertWhenIdle(key, lines, { setLog, isStale, retryMs, maxTries });
  } catch {
    return false;
  }
}
