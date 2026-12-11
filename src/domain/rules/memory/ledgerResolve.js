// 怨的解开（小狐狸钦定）：怨气要记着，但后来证明是误会、已经说开的，要能解开；恩（投机、温存这类美好的记忆）不解开。
// 是不是误会交记账小模型按本轮叙事判，不用正则猜；只看这一回合在场、仍有未解开的怨的人。
// 解开不删原文：条目打 resolved / resolvedTurn / resolveWhy，当时扣掉的好感按条目记的 delta 回补。
// 提示词注册在此，AI 调用在 engine/ports/ledgerResolve.js。
import { definePrompt } from "../prompt/registry.js";
import { normalizeLedgerEntries, heartEntryText } from "./npcLedgerCore.js";

export const RESOLVE_WHY_MAX = 40;
export const RESOLVE_CANDIDATES_PER_NPC = 4;

/** 本回合该问一问的怨：在场且搭上话的人身上、还没解开的怨，每人最近几笔。 */
export function openGrudgeCandidates(varTree, names = []) {
  const out = [];
  for (const who of [...new Set(names.filter(Boolean))]) {
    const raw = varTree?.角色?.[who]?.心账;
    const open = normalizeLedgerEntries(raw).filter((e) => e.tag === "怨" && !e.resolved).slice(-RESOLVE_CANDIDATES_PER_NPC);
    for (const e of open) out.push({ who, id: e.id, summary: e.summary, detail: e.detail, turn: e.turn });
  }
  return out;
}

export function parseLedgerResolve(text, candidates = []) {
  const allowed = new Set(candidates.map((c) => `${c.who}\u0000${c.id}`));
  const m = String(text ?? "").match(/\{[\s\S]*\}/);
  if (!m) return [];
  let obj = null;
  try { obj = JSON.parse(m[0]); } catch { return []; }
  const list = Array.isArray(obj?.resolved) ? obj.resolved : [];
  const seen = new Set();
  const out = [];
  for (const r of list) {
    const key = `${r?.who}\u0000${r?.id}`;
    if (!allowed.has(key) || seen.has(key)) continue;
    const why = String(r?.why || "").replace(/\s+/g, " ").trim();
    if (!why) continue; // 说不出为什么解开，就不算解开
    seen.add(key);
    out.push({ who: r.who, id: r.id, why: why.length > RESOLVE_WHY_MAX ? `${why.slice(0, RESOLVE_WHY_MAX)}…` : why });
  }
  return out;
}

/**
 * 把解开的怨写回心账并回补好感。返回 { varTree, logs }；回补按条目 delta 取反、只回补负数，夹在 0~100。
 */
export function applyLedgerResolutions(varTree, resolutions = [], turn = 0) {
  const 角色 = { ...(varTree?.角色 || {}) };
  const logs = [];
  for (const r of resolutions) {
    const rec = 角色[r.who];
    if (!Array.isArray(rec?.心账)) continue;
    let hit = null;
    const list = rec.心账.map((e) => {
      if (e?.id !== r.id || e?.tag !== "怨" || e?.resolved) return e;
      hit = e;
      return { ...e, resolved: true, resolvedTurn: turn, resolveWhy: r.why };
    });
    if (!hit) continue;
    const refund = Number.isFinite(hit.delta) && hit.delta < 0 ? -hit.delta : 0;
    const before = Number(rec.好感度);
    const next = refund && Number.isFinite(before) ? Math.min(100, Math.max(0, before + refund)) : before;
    角色[r.who] = { ...rec, 心账: list, ...(refund && Number.isFinite(before) ? { 好感度: next } : {}) };
    logs.push({ t: "stat", memory: "heart", who: r.who, text: `  📒 ${r.who}放下一笔〔怨·${hit.summary || "旧怨"}〕：${heartEntryText(hit) ? `${heartEntryText(hit)}——` : ""}${r.why}` });
    if (refund && Number.isFinite(before) && next !== before) {
      logs.push({ t: "affection", text: `  💗 ${r.who} 好感度 +${Math.round((next - before) * 10) / 10}（${before} → ${next}）` });
    }
  }
  return { varTree: { ...(varTree || {}), 角色 }, logs };
}

export function registerLedgerResolveCalls() {
  definePrompt("block", "ledger.resolve.sys", {
    label: "怨的解开判定系统指令",
    slot: "sys",
    text: () => `你是幕后记账的小账房。下面列出几笔此人对主角记下的「怨」。只依据本轮叙事正文判断：哪一笔在这一回合里被明白说开了——当初是误会，此人已经知道了真相；或主角诚心赔了不是、此人明明白白原谅了。以下都不算解开：此人只是嘴上不计较、心里仍有气；只是这一回合聊得愉快；正文里没提到那件事。拿不准就不解开。每笔解开的写一句为什么（不超过四十字，主角称「你」）。只输出 JSON，不要解释、不要 markdown：
{"resolved":[{"who":"人名","id":"账目编号","why":"为什么解开"}]}
一笔都没解开就输出 {"resolved":[]}`,
  });
  definePrompt("block", "ledger.resolve.user", {
    label: "本轮主角行动、叙事与未解开的怨",
    slot: "user",
    text: (ctx) => `【主角这一回合】${ctx.isTalk ? "开口说" : "所为"}：${ctx.cmd || "（无）"}

【本轮叙事】
${ctx.narration || "（无）"}

【未解开的怨】
${(ctx.candidates || []).map((c) => `${c.who}｜${c.id}｜${c.detail || c.summary || "（无题）"}`).join("\n") || "（无）"}`,
  });
  definePrompt("call", "ledger.resolve", {
    group: "async",
    label: "怨的解开判定",
    execution: "async_background",
    route: "extraction",
    small: true,
    reviewDesc: "按本轮叙事判断哪笔怨已被说开（误会澄清或诚心赔罪获原谅），恩不在此列；不在名单里的账目自动剔除",
    tokenLimitKey: "extraction",
    defaultMaxTokens: 400,
    join: "",
    blocks: ["ledger.resolve.sys", "ledger.resolve.user"],
    vet: (text, ctx) => ({ ok: true, value: parseLedgerResolve(text, ctx.candidates || []) }),
    offline: () => [],
  });
}

registerLedgerResolveCalls();
