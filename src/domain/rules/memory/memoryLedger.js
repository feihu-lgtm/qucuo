// 记忆上账：谁记了什么，写清具体内容，主栏的「账」行与中栏「记忆」页都看得到同一份。
// 三个来源：
//   心账（varTree.角色[名].心账）    这个人对你记下的恩、怨、欠、诺、见；本回合新落的条目补上 detail（你说了什么、对方回了什么）
//   知晓（varTree.世界.知识领域.事实） 谁知道了哪件事、怎么知道的（亲历、传闻、告知……）
//   低语（varTree.世界.低语录）       同屋两人凑一处说的话：主栏先落「低声说了几句」，点一下变成真正说的内容
// 纯函数：回合前后两棵 varTree 做差，返回 { changes, logs }；整合视图 buildMemoryBook 只读。
import { normalizeLedgerEntries } from "./npcLedgerCore.js";

const PLAYER_NAMES = new Set(["主角", "你", "玩家"]);
const clip = (s, n) => { const t = String(s ?? "").trim(); return t.length > n ? `${t.slice(0, n)}…` : t; };
const factsOf = (tree) => tree?.世界?.知识领域?.事实 || {};
const knowersOf = (fact) => {
  const raw = fact?.知晓者 || {};
  if (Array.isArray(raw)) return Object.fromEntries(raw.filter((k) => k?.name).map((k) => [k.name, { 途径: k.途径 || "" }]));
  return raw;
};
const isPlayer = (name, playerName) => PLAYER_NAMES.has(name) || (playerName && name === playerName);

// 本回合新落的心账与新知晓。
export function memoryDelta(beforeTree, afterTree, { playerName = "" } = {}) {
  const heart = [];
  for (const [who, attrs] of Object.entries(afterTree?.角色 || {})) {
    const before = new Set((beforeTree?.角色?.[who]?.心账 || []).map((e) => e?.id).filter(Boolean));
    for (const entry of attrs?.心账 || []) {
      if (entry?.id && !before.has(entry.id)) heart.push({ who, entry });
    }
  }
  const know = [];
  const beforeFacts = factsOf(beforeTree);
  for (const [id, fact] of Object.entries(factsOf(afterTree))) {
    const prev = knowersOf(beforeFacts[id]);
    const fresh = Object.entries(knowersOf(fact))
      .filter(([name]) => !prev[name] && !isPlayer(name, playerName))
      .map(([name, info]) => ({ name, via: info?.途径 || "" }));
    if (fresh.length) know.push({ id, summary: String(fact?.摘要 || "").trim(), knowers: fresh });
  }
  return { heart, know };
}

// 回合收尾的记忆上账：落一组「账」行（t: stat，主栏账行与卷宗「账」都收）。
// 新心账的「具体内容」不在这里用正则摘，交记账模型（ledger.detail）写好后再回填：
// 这里只给出要补的条目（detailJobs），账行挂 memoryKey 供回填时接上那一句。
export const ledgerKey = (who, id) => `${who}\u0000${id}`;
export function memoryLedgerResult({ beforeTree, afterTree, playerName = "" } = {}) {
  if (!afterTree) return null;
  const { heart, know } = memoryDelta(beforeTree || {}, afterTree, { playerName });
  if (!heart.length && !know.length) return null;
  const logs = [];
  const detailJobs = [];
  for (const { who, entry } of heart) {
    const what = [entry.tag, entry.summary].filter(Boolean).join("·");
    const key = entry.detail ? null : ledgerKey(who, entry.id);
    if (key) detailJobs.push({ who, id: entry.id, tag: entry.tag || "", summary: entry.summary || "" });
    logs.push({ t: "stat", memory: "heart", who, ...(key ? { memoryKey: key } : {}), text: `  📒 ${who}记下一笔${what ? `〔${what}〕` : ""}${entry.detail ? `：${entry.detail}` : ""}` });
  }
  // 同一句摘要的几条事实并成一行、同一个人只列一次（「珍珠知道了」同句连出三行的实证）
  const bySummary = new Map();
  for (const { summary, knowers } of know) {
    if (!summary) continue;
    const merged = bySummary.get(summary) || new Map();
    for (const k of knowers) if (!merged.has(k.name)) merged.set(k.name, k);
    bySummary.set(summary, merged);
  }
  for (const [summary, merged] of bySummary) {
    const knowers = [...merged.values()];
    const vias = [...new Set(knowers.map((k) => k.via).filter(Boolean))];
    logs.push({ t: "stat", memory: "know", knowers: knowers.map((k) => k.name), text: `  📒 ${knowers.map((k) => k.name).join("、")}知道了：${clip(summary, 80)}${vias.length ? `（${vias.join("、")}）` : ""}` });
  }
  if (!logs.length) return null;
  return { logs, ...(detailJobs.length ? { detailJobs } : {}) };
}

// 记账模型回来后：把一句具体内容写进心账条目，并接到对应账行末尾
export function applyLedgerDetails(varTree, jobs = [], details = {}) {
  const 角色 = { ...(varTree?.角色 || {}) };
  for (const job of jobs) {
    const detail = details[job.who];
    const rec = 角色[job.who];
    if (!detail || !Array.isArray(rec?.心账)) continue;
    角色[job.who] = { ...rec, 心账: rec.心账.map((e) => (e?.id === job.id && !e.detail ? { ...e, detail } : e)) };
  }
  return { ...(varTree || {}), 角色 };
}
export function patchLedgerLogs(log = [], jobs = [], details = {}) {
  const keyed = new Map(jobs.filter((j) => details[j.who]).map((j) => [ledgerKey(j.who, j.id), details[j.who]]));
  if (!keyed.size) return log;
  return log.map((e) => (e?.memoryKey && keyed.has(e.memoryKey) && !e.detailFilled ? { ...e, text: `${e.text}：${keyed.get(e.memoryKey)}`, detailFilled: true } : e));
}

// 低语录：同屋微互动的原话留底，整合视图里同样点一下就变成真正的内容。
export const WHISPER_LOG_MAX = 60;
export function appendWhisper(world, record) {
  return [...(Array.isArray(world?.低语录) ? world.低语录 : []), record].slice(-WHISPER_LOG_MAX);
}

// 中栏「记忆」页：心账、知晓、低语三类按回合倒序合在一处。
export function buildMemoryBook(varTree, { playerName = "", limit = 300 } = {}) {
  const rows = [];
  for (const [who, attrs] of Object.entries(varTree?.角色 || {})) {
    // 直接读归一化后的条目（具体内容、好感增减、解开状态都在里头）；旧写法按下标回查原数组，
    // 原数组里有空条目时会错位，把别笔账的内容挂到这一笔上。
    normalizeLedgerEntries(attrs?.心账).forEach((e) => {
      rows.push({
        id: `heart:${who}:${e.id}`, kind: "heart", turn: e.turn, place: e.place, who,
        tag: e.tag, label: `${e.tag}${e.summary ? `·${e.summary}` : ""}`, text: e.detail || e.summary || "",
        delta: Number.isFinite(e.delta) ? e.delta : null,
        resolved: e.tag === "怨" && e.resolved, resolveWhy: e.resolveWhy || "", resolvedTurn: e.resolvedTurn,
      });
    });
  }
  for (const [id, fact] of Object.entries(factsOf(varTree))) {
    const summary = String(fact?.摘要 || "").trim();
    if (!summary) continue;
    const knowers = Object.entries(knowersOf(fact)).filter(([name]) => !isPlayer(name, playerName));
    if (!knowers.length) continue;
    rows.push({
      id: `know:${id}`, kind: "know", turn: Number(fact.诞生回合) || 0, place: fact.房间?.据点 || "",
      who: knowers.map(([n]) => n).join("、"), label: fact.标签 || "知晓", text: summary,
      via: knowers.map(([n, info]) => `${n}${info?.途径 ? `（${info.途径}）` : ""}`).join("、"),
    });
  }
  (varTree?.世界?.低语录 || []).forEach((w, i) => {
    if (!w) return;
    rows.push({
      id: `whisper:${w.turn}:${i}`, kind: "whisper", turn: Number(w.turn) || 0, place: [w.place, w.inner].filter(Boolean).join("·"),
      who: [w.a, w.b].filter(Boolean).join("、"), label: "低语", text: String(w.line || "").trim(), reveal: w.reveal || "",
    });
  });
  return rows.sort((a, b) => b.turn - a.turn).slice(0, limit);
}

export const MEMORY_BOOK_FILTERS = Object.freeze([
  { id: "all", label: "全部" }, { id: "heart", label: "心账" }, { id: "grudge", label: "未解的怨" }, { id: "know", label: "知晓" }, { id: "whisper", label: "低语" },
]);

// 账本里某人的一行总账：好感、恩几笔、怨几笔（其中已说开几笔）、欠诺见各几笔。
export function heartTally(varTree, who) {
  const rec = varTree?.角色?.[who];
  const entries = normalizeLedgerEntries(rec?.心账);
  const count = (tag) => entries.filter((e) => e.tag === tag).length;
  const affection = Number(rec?.好感度);
  return {
    who, affection: Number.isFinite(affection) ? affection : null,
    恩: count("恩"), 怨: count("怨"), 怨已说开: entries.filter((e) => e.tag === "怨" && e.resolved).length,
    欠: count("欠"), 诺: count("诺"), 见: count("见"),
  };
}
