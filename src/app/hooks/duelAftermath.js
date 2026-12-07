// 战后主栏日志顺序（PR-4，主人实测「结局描写跑到结算前面」）——四段锚点顺序：
//   ① 战斗先结算：开场抬头 → 战斗结算账单（含掉落卡）→【战果】
//   ② 正文回填：逐回合战报占位 → 结局（结局描写与战果叙事同批回填到这里）
//   ③ 市井恶行收场（closeCrime 的收场标头与其回填，追加在本批之后）
//   ④ 同伴 / 旁观反应（更晚落的日志）
// 回填一律按锚点行原位插入（insertBackfill），AI 回包早晚都不改上面的段落先后。
import { DUEL_END_SLOT, DUEL_RESULT_SLOT } from "../../domain/rules/combat/duelBrief.js";

const DUEL_HEADER_RE = /── 与.+(切磋|恶战|生死相搏) ──/;

// settleLogs：settleNpcDuel 的结算日志（首条可能是开场抬头）；factLines：逐回合占位 + 结局锚点；resultLine：【战果】行。
export function orderDuelAftermath({ settleLogs = [], factLines = [], resultLine = null }) {
  const list = Array.isArray(settleLogs) ? settleLogs : [];
  const hasHeader = list.length > 0 && DUEL_HEADER_RE.test(list[0]?.text || "");
  const header = hasHeader ? [list[0]] : [];
  const settle = hasHeader ? list.slice(1) : list;
  return [...header, ...settle, ...(resultLine ? [resultLine] : []), ...factLines];
}

// 战果叙事并进结局段：【战果】行已提到结算段，不再挂回填槽；结局与战果两段描写同落在结局锚点下（结局在前）。
export function foldResultIntoEnding(slots) {
  if (!slots || typeof slots !== "object" || Array.isArray(slots)) return slots;
  const result = typeof slots[DUEL_RESULT_SLOT] === "string" ? slots[DUEL_RESULT_SLOT].trim() : "";
  if (!result) return slots;
  const next = { ...slots };
  delete next[DUEL_RESULT_SLOT];
  const ending = typeof next[DUEL_END_SLOT] === "string" ? next[DUEL_END_SLOT].trim() : "";
  next[DUEL_END_SLOT] = ending ? `${ending}\n\n${result}` : result;
  return next;
}
