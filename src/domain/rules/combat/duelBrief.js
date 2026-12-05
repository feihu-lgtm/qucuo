// 战报（BATTLE-2）：占位留数，回填去数。
//
// 系统先落一份带精确点数的事实行（交叉动作矩阵 clashFact.js：谁以什么招打谁、受创多少、余多少、谁倒下），
// 玩家等待时就能看清胜负；同时把每次受创换算成打击力度与剩余体态档位（vitalityScale.js），喂给说书人。
// 说书人写完，逐回合、结局收势、战果三类正文原位替换占位行，带数的事实行收进「查招式账」（默认收起）。
// AI 没配或失败时保留占位事实行，不再拼「某某吃亏」这种兜底。插回走 log/backfill.js 公共件。

import { tagBackfill } from "../log/backfill.js";
import { loadCopy } from "../../../copy/loadCopy.js";
import { duelRoundToClash, formatClashFact } from "./clashFact.js";
import { FIGHT_WORD } from "./fightKind.js";
import { vitalityState } from "./vitalityScale.js";
import { npcGear } from "../npc/npcContext.js";

const kindOf = (opts = {}) => opts.fightKind || (opts.lethal ? "lethal" : "spar");

// 一回合 → { placeholder, promptFact }：团战每击已在 TeamDuelScreen 按矩阵产好，单挑这里现算
function roundFacts(round, fightKind) {
  if (Array.isArray(round?.teamLines)) {
    const ph = round.teamLines.map((e) => String(e.teamText || e.text || "").trim()).filter(Boolean);
    const pf = round.teamLines.map((e) => String(e.promptFact || e.teamText || e.text || "").trim()).filter(Boolean);
    return { placeholder: ph.join("") || "团战交锋。", promptFact: pf.join("") || "团战交锋。" };
  }
  return formatClashFact(duelRoundToClash(round), { fightKind });
}

// 带数的占位事实行：「第2回合 云无月正运起「回气」调息，你趁隙以「漫天花雨」突袭云无月，云无月受创68点（余1177/1245）。」
export function duelFactLine(round, opts = {}) {
  return `第${round?.round ?? "?"}回合 ${roundFacts(round, kindOf(opts)).placeholder}`;
}

// 去数的说书人事实行：同一句，点数换成「受了轻创，此刻游刃有余」
export function duelPromptLine(round, opts = {}) {
  return `第${round?.round ?? "?"}回合 ${roundFacts(round, kindOf(opts)).promptFact}`;
}

export const DUEL_END_SLOT = "end";
export const DUEL_RESULT_SLOT = "result";
// B17：战利品交接白描槽——与战报同批 AI 调用产出，原位插到末条战利品账行下。
export const DUEL_LOOT_SLOT = "loot";

// 逐回合与结局的占位行：foldOnFill——描写回填后，这些带数的行收进「查招式账」
export function duelFactLogs(rounds, key, outcomeText, opts = {}) {
  const list = Array.isArray(rounds) ? rounds : [];
  return tagBackfill([
    ...list.map((round) => ({ t: "sys", text: `  ${duelFactLine(round, opts)}`, foldOnFill: true })),
    { t: "sys", text: `  结局 ${outcomeText || "未分胜负"}`, fillSlot: DUEL_END_SLOT, foldOnFill: true },
  ], key);
}

const LETHAL_RULE = {
  lethal: "这是生死相搏。倒下的敌人是死了，写清他怎么断气，写得狠但不渲染血腥细节；你若倒下，写你重伤倒地、没有死；不写抱拳致意之类的礼数。",
  hostile: "这是敌对的恶战。败者重伤退避或倒地不起，不写抱拳致意之类的礼数。",
  spar: "这是点到为止的切磋。输的一方自知不敌，抱拳认输或告饶，赢的一方怎么收手，场面怎么落回日常。",
};
const NARRATION_COPY = loadCopy("duelNarration.txt").trim();

// 给说书人的数据：只列去数的事实与档位，人物外貌兵刃作钩子；要求逐回合、结局、战果三类正文，输出 JSON
export function buildDuelNarrationPrompt(rounds, { outcomeText = "", place = "", aftermath = "", summary = false, lootFacts = null, resultFacts = "", castBriefs = [], ...opts } = {}) {
  const list = Array.isArray(rounds) ? rounds : [];
  const fightKind = kindOf(opts);
  const lootLines = [];
  if (lootFacts) {
    for (const item of lootFacts.items || []) lootLines.push(`· ${item.quality ? `${item.quality}品` : ""}${item.name}`);
    if (lootFacts.money > 0) lootLines.push(`· 银两 ${lootFacts.money} 两`);
  }
  const schema = `{"rounds":["第1回合描写", …共${list.length}条],"ending":"结局收势","result":"战果描写"${summary ? ',"summary":"三十字内客观概述"' : ""}${lootLines.length ? ',"loot":"一句交接收束"' : ""}}`;
  const extras = [
    aftermath ? "末尾另附「收尾」梗概：结局收势把它写成完整的收尾，交代这件事怎么作结，梗概里的事实照抄不另造。" : "",
    summary ? "另给整场写一句客观概述（不超过三十字，只陈述谁和谁交手、胜负如何），记作 summary。" : "",
    lootLines.length ? "另写一句交接收束（不超过四十字），交代战利品怎么到你手里，名目照抄不添新物，记作 loot。" : "",
  ].filter(Boolean).join("\n");
  const sys = NARRATION_COPY
    .replace("{fightWord}", FIGHT_WORD[fightKind])
    .replace("{lethalRule}", LETHAL_RULE[fightKind])
    .replace("{schema}", schema) + (extras ? `\n${extras}` : "");
  const user = [
    place ? `地点：${place}` : "",
    castBriefs.length ? `在场人物：\n${castBriefs.join("\n")}` : "",
    ...list.map((round) => duelPromptLine(round, { fightKind })),
    `结局：${outcomeText || "未分胜负"}`,
    resultFacts ? `战果：${resultFacts}` : "",
    aftermath ? `收尾：${aftermath}` : "",
    lootLines.length ? `战利品：\n${lootLines.join("\n")}` : "",
  ].filter(Boolean).join("\n");
  return { sys, user };
}

// 宽容解析：JSON 不全时逐字段捞；回合按下标对齐，缺哪条哪条保留占位
export function parseDuelNarration(text, roundCount) {
  if (typeof text !== "string" || !text.trim()) return null;
  const body = text.replace(/^```(?:json)?\s*|\s*```$/g, "").trim();
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  let data = null;
  if (start >= 0 && end > start) { try { data = JSON.parse(body.slice(start, end + 1)); } catch { data = null; } }
  if (!data) {
    const field = (k) => { const m = body.match(new RegExp(`"${k}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`)); try { return m ? JSON.parse(`"${m[1]}"`) : ""; } catch { return ""; } };
    const arr = body.match(/"rounds"\s*:\s*\[([\s\S]*?)\]/);
    let rounds = [];
    if (arr) { try { rounds = JSON.parse(`[${arr[1]}]`); } catch { rounds = []; } }
    data = { rounds, ending: field("ending"), result: field("result"), summary: field("summary"), loot: field("loot") };
  }
  const rounds = Array.isArray(data?.rounds) ? data.rounds.map((line) => String(line ?? "").trim()) : [];
  const ending = typeof data?.ending === "string" ? data.ending.trim() : "";
  const result = typeof data?.result === "string" ? data.result.trim() : "";
  if (!rounds.some(Boolean) && !ending && !result) return null;
  const summary = typeof data?.summary === "string" ? data.summary.trim() : "";
  const loot = typeof data?.loot === "string" ? data.loot.trim() : "";
  return { rounds: rounds.slice(0, Math.max(0, Number(roundCount) || 0)), ending, result, summary, ...(loot ? { loot } : {}) };
}

// 不再用短语池或「某某吃亏」兜底：AI 没写成就保留新版主谓宾事实行。保留导出供旧调用方。
export function phraseNarration() {
  return null;
}

// 解析结果转成 backfill 的 slot → 描写：回合按下标，结局、战果、交接各有槽
export function duelNarrationSlots(narration) {
  if (!narration) return null;
  const slots = { ...(narration.rounds || []), [DUEL_END_SLOT]: narration.ending };
  if (narration.result) slots[DUEL_RESULT_SLOT] = narration.result;
  if (narration.loot) slots[DUEL_LOOT_SLOT] = narration.loot;
  return slots;
}

// 战果（BATTLE-2）：占位行带数（胜负、你的气血、银两与掉落），回填成战果描写后收进「查招式账」。
// spoils=null 表示数据侧明写点到为止的比试（擂台/试炼）；其余一律给 { money, items }。
export function battleResultLine({ outcome, foeName = "对手", remainingHp = null, spoils = null, ...opts } = {}) {
  const fightKind = kindOf(opts);
  const verdict = outcome === "win"
    ? `你胜，${foeName}${fightKind === "lethal" ? "气绝身亡" : fightKind === "hostile" ? "倒地不起" : "抱拳认输"}`
    : outcome === "lose" ? `你败了，${fightKind === "spar" ? `向${foeName}抱拳认输` : "重伤倒地"}` : "双方未分胜负";
  const hp = Array.isArray(remainingHp) ? `你余气血${Math.max(0, remainingHp[0])}/${remainingHp[1]}。` : "";
  let gain = "";
  if (!spoils) gain = "这是点到为止的比试，按赛规另有赏格，不夺对方的银两与东西。";
  else if (outcome === "win") {
    const parts = [spoils.money > 0 ? `银两${spoils.money}两` : "", ...(spoils.items || []).map((n) => `「${n}」`)].filter(Boolean);
    gain = parts.length ? `缴获${parts.join("、")}。` : `${foeName}身上没搜出什么。`;
  } else gain = "无从缴获。";
  return { t: "sys", text: `  【战果】${verdict}。${hp}${gain}`, battleResult: true, fillSlot: DUEL_RESULT_SLOT, foldOnFill: true };
}

// 战果的去数事实（喂说书人）：胜负、双方体态、对方是死是走、缴获
export function battleResultFacts({ outcome, foeName = "对手", remainingHp = null, foeHp = null, spoils = null, ...opts } = {}) {
  const fightKind = kindOf(opts);
  const mine = Array.isArray(remainingHp) ? vitalityState(remainingHp[0], remainingHp[1], { isPlayer: true, fightKind }) : "";
  const theirs = Array.isArray(foeHp) ? vitalityState(foeHp[0], foeHp[1], { fightKind }) : "";
  const fate = outcome === "lose" ? "安然离去" : outcome === "win" && fightKind !== "lethal" ? "认栽收手" : "";
  const gainParts = spoils && outcome === "win" ? [spoils.money > 0 ? `银两${spoils.money}两` : "", ...(spoils.items || []).map((n) => `「${n}」`)].filter(Boolean) : [];
  return [
    outcome === "win" ? "你胜" : outcome === "lose" ? "你败" : "未分胜负",
    mine ? `你此刻${mine}` : "",
    theirs ? `${foeName}此刻${theirs}${fate ? `，${fate}` : ""}` : "",
    gainParts.length ? `缴获${gainParts.join("、")}` : "无缴获",
  ].filter(Boolean).join("；");
}

// 某人在整场里最后一次留下的气血 [余, 上限]（单挑看 B 侧，团战按名字找）
export function lastHpOf(battleLog, name) {
  for (const e of [...(Array.isArray(battleLog) ? battleLog : [])].reverse()) {
    const r = e?.result || {};
    if (r.nameB === name && Array.isArray(r.hpAfterB)) return r.hpAfterB;
    if (r.nameA === name && Array.isArray(r.hpAfterA)) return r.hpAfterA;
  }
  return null;
}

// 在场人物一句话钩子（身份与随身兵刃），给说书人把外貌兵刃融进打斗
export function castBriefsOf(state, battleLog, foe) {
  const names = new Set([foe?.name]);
  for (const e of Array.isArray(battleLog) ? battleLog : []) {
    for (const n of [e?.result?.nameA, e?.result?.nameB, e?.actor?.name, e?.target?.name]) if (n && n !== "你") names.add(n);
  }
  const roomNpcs = state?.room?.npcs || [];
  return [...names].filter(Boolean).slice(0, 5).map((name) => {
    const npc = (name === foe?.name ? foe : null) || roomNpcs.find((n) => n.name === name) || { name };
    const gear = npcGear(npc).slice(0, 3);
    return [name, npc.title || npc.brief, gear.length ? `随身${gear.join("、")}` : ""].filter(Boolean).join("，");
  });
}
