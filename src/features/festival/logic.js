// 跑马大会·玩法动作。全部返回 {changes, logs, settle?} 由 applyResult 落盘。
// 比武与子夜打斗不走这里——走任务 pendingQuestBranch + buildQuestFoe 的切磋链路，
// 打赢后 settleNpcDuel 自动推进任务发奖，与现有分支战一致。
import { add, applyWrite } from "../../domain/rules/state/applyWrite.js";
import { QUCUO_QUESTS } from "../../domain/data/quests/qucuoQuests.js";
import { forceAdvanceQuest } from "../quest/logic.js";
import {
  contestFlag,
  companionFlag,
  nightDoneFlag,
  FESTIVAL_CONTESTS,
  FESTIVAL_COMPANIONS,
  FESTIVAL_COMPANION_FAVOR,
  MIDNIGHT_FLAG,
  MIDNIGHT_EVENTS,
} from "../../domain/data/festival/festivalData.js";
import {
  contestResult,
  resolveHorseRace,
  isContestOpen,
  resolveBet,
  isNightTalkHour,
  isMidnightHour,
  pickMidnightEvent,
} from "../../domain/rules/festival/rules.js";
import { NIGHT_SCENE_PROMPTS } from "../../domain/data/festival/nightScenes.js";
import { getPaomaCycleInfo } from "../../domain/rules/festival/paomaSchedule.js";
// U10 转口：UI 不直引 domain/rules（层红线的棘轮只减不增）。
export { INN_FEED_COST, INN_BATH_COST, INN_FEED_ITEM, innEventFlag, horseFedFlag } from "../../domain/rules/festival/paomaInn.js";
export { getPaomaCycleInfo } from "../../domain/rules/festival/paomaSchedule.js";
import { seededRand } from "../../utils/seededRandom.js";

// 月度相位门禁（设计稿 1.1）：只在正日（active）开闸——赛事/下注/同游/夜话/子夜都一样。
// 不满足返回系统提示文案；满足返回 null。idle 报整天数，prep 点明筹备周。
function paomaPhaseRefuse(state) {
  const info = getPaomaCycleInfo(state?.time);
  if (info.phase === "active") return null;
  return info.phase === "prep"
    ? `跑马大会还有 ${info.daysLeft} 天开场——眼下正是筹备周，台上还没开张。`
    : `跑马大会还有 ${info.daysLeft} 天，眼下会场还没支起来。`;
}

const noOp = () => ({ logs: [] });
const err = (text) => ({ logs: [{ t: "err", text: `  ${text}` }] });

// forceAdvanceQuest 的 changes 全是函数式更新；与本特性自己的 changes 逐键合并。
function mergeChange(changes, key, update) {
  const prev = changes[key];
  changes[key] = prev === undefined
    ? update
    : (value) => (typeof update === "function" ? update(typeof prev === "function" ? prev(value) : prev) : update);
}

function mergeChanges(changes, more) {
  for (const [key, update] of Object.entries(more || {})) mergeChange(changes, key, update);
}

// 好感度变更：走 applyWrite 拿 0-100 截断与最终值，写进 varTree 更新函数。

// —— npcId 名册解析（U9 Review）：按 ID 锁定人物，重名（梅朵三处）不错账 ——
import { NPC_POOL } from "../../domain/data/npc/npcPool.js";
import { ADVENTURER_POOL_IP as ADVENTURERS_IP } from "../../domain/data/dungeon/adventurersIP.js";
import { intimacyGate } from "../../domain/rules/npc/intimacy.js";
import { RESIDENT_NPCS } from "../../domain/data/npc/residentNpcs.js";

export function resolveFestivalNpc(npcId) {
  if (!npcId) return null;
  const poolHit = (NPC_POOL || []).find?.((n) => n.id === npcId) || NPC_POOL?.[npcId] || null;
  if (poolHit) return { name: poolHit.name, npc: poolHit };
  const advHit = (ADVENTURERS_IP || []).find?.((n) => n.id === npcId) || null;
  if (advHit) return { name: advHit.name, npc: advHit };
  for (const group of Object.values(RESIDENT_NPCS || {})) {
    const hit = (Array.isArray(group) ? group : []).find((n) => n.id === npcId);
    if (hit) return { name: hit.name, npc: hit };
  }
  return null;
}

function favorChange(state, changes, name, delta) {
  const patched = applyWrite({ ...state, varTree: state.varTree }, add(["角色", name, "好感度"], delta));
  const finalValue = patched.finalValue;
  mergeChange(changes, "varTree", (prev) =>
    applyWrite({ ...state, varTree: prev }, add(["角色", name, "好感度"], delta)).state.varTree);
  return finalValue;
}

// 按 npcId 读写好感：解析名册规范名后走 favorChange——重名人物各归各账。
function favorChangeByNpcId(state, changes, npcId, delta) {
  const hit = resolveFestivalNpc(npcId);
  if (!hit) return null;
  return { finalValue: favorChange(state, changes, hit.name, delta), canonName: hit.name, npc: hit.npc };
}

function favorOf(state, name) {
  return Number(state.varTree?.角色?.[name]?.好感度) || 0;
}

const dayOf = (state, dayIdx) => (dayIdx ?? Math.floor((state.time || 0) / 24));
const hourOf = (state) => (state.time || 0) % 24;

// —— 赛事参赛（跑马/射箭，比分线制；比武走 combat 不在这） ——
// —— 参赛（#752 U9 叙事先行重构）：probe 纯探闸、settle 纯落账，facts 只作 AI 提示词。
// 落账顺序倒置：先 AI 写比赛经过（segments 结构化数据进提示词）→ 成功才按最新状态
// 重裁落账；AI 失败/空正文不写参赛 flag、不推进任务、不发奖（narrateFestivalBeat 编排）。
export function probeEnterContest(state, contestId, dayIdx) {
  const contest = FESTIVAL_CONTESTS[contestId];
  if (!contest || !contest.statLine) return { pass: false, refuse: "这项赛事今年没开。" };
  const refuse = paomaPhaseRefuse(state);
  if (refuse) return { pass: false, refuse };
  const day = dayOf(state, dayIdx);
  const flag = contestFlag(contestId, "enter", day);
  if ((state.flags || []).includes(flag)) return { pass: false, refuse: `今日${contest.title}已比过，明日再来。` };
  if (!isContestOpen(contest, hourOf(state))) return { pass: false, refuse: `${contest.title}未开场，候着时辰再来。` };
  return { pass: true, day, flag, contest };
}

// 结构化裁决事实：赛马走三段（种子化重裁稳定）；其余赛事单滚。tactics 由 UI 三段策略选择传入。
export function judgeContest(state, contestId, { tactics } = {}) {
  const contest = FESTIVAL_CONTESTS[contestId];
  if (contestId === "saima") {
    const r = resolveHorseRace({
      special: state.char?.special,
      tactics,
      meiduoPrepDone: (state.flags || []).includes("paoma_prep_meiduo_done"),
      // 只认本届（Review #1）：跨届喂过不算——往届旗是别的 monthIndex。
      horseFed: (state.flags || []).includes(`paoma_horse_fed_${getPaomaCycleInfo(state.time).monthIndex}`),
      rng: seededRand(0, `paomaRace|${getPaomaCycleInfo(state.time).monthIndex}`),
    });
    return { score: r.finalScore, win: r.won, segments: r.segments, tactics: tactics || ["steady", "inner", "sprint"] };
  }
  const { score, win } = contestResult(state.char, contest);
  return { score, win, segments: null };
}

// 落账（重裁同源）：flags/任务推进/赏金。3.4 奖励口径——首次夺魁只发 onReach（任务内），
// 以后各届夺魁只发 purse 银两，两者不叠加、不双发。
export function settleEnterContest(state, contestId, { tactics, dayIdx, judged: judgedOverride } = {}) {
  const probe = probeEnterContest(state, contestId, dayIdx);
  if (!probe.pass) return { changes: {}, logs: probe.refuse ? [{ t: "err", text: `  ${probe.refuse}` }] : [] };
  const { contest, day, flag } = probe;
  // 重裁只重验闸、不重摇骰：adjudicate 阶段裁定的成绩/胜负原样落账，
  // 否则非种子项目（射箭）预裁与落账各摇一次，正文报赢账上记输（Review 实证）。
  const judged = judgedOverride || judgeContest(state, contestId, { tactics });
  const { score, win } = judged;
  const flags = state.flags || [];
  const changes = { flags: [...flags, flag], time: (state.time || 0) + 1 };
  const logs = [{
    t: "sys",
    text: `  【跑马大会·${contest.title}】你拿了 ${score} 分，魁首${contest.champion?.name || "擂主"} ${contest.champion?.score ?? "—"} 分${win ? "——夺魁！" : "。"}`,
  }];
  const facts = contestFactsText(contest, contestId, judged, state);
  if (!win) return { changes, logs, settle: contest.loseSettle, facts };
  // 首次夺魁：onReach 经任务链发（forceAdvanceQuest），不叠加 purse；
  // 任务已完成后各届再夺魁：只发 purse 银两。
  const quest = QUCUO_QUESTS.find((q) => q.id === `paoma_${contestId}`);
  const questDone = state.questProgress?.[`paoma_${contestId}`]?.status === "completed";
  if (quest && !questDone) {
    mergeChanges(changes, forceAdvanceQuest(state, quest, contest.questFlag, Date.now()).changes);
  } else if (contest.purse) {
    changes.char = { ...state.char, money: (state.char?.money || 0) + contest.purse };
    logs.push({ t: "sys", text: `  【跑马大会·${contest.title}】再夺魁首，赏银 ${contest.purse} 两。` });
  }
  return { changes, logs, settle: contest.winSettle, facts };
}

// 事实提示词：只作 AI 写正文的素材，绝不直接进玩家正文（统一律）。
function contestFactsText(contest, contestId, judged, state) {
  const lines = [
    `赛事：${contest.title}（跑马大会正日）`,
    `玩家成绩 ${judged.score} 分，魁首${contest.champion?.name || "擂主"} ${contest.champion?.score ?? "—"} 分，结果：${judged.win ? "夺魁" : "未夺魁"}`,
  ];
  if (judged.segments) {
    const names = { inner: "内道抢弯", steady: "稳扎稳打", sprint: "末段冲刺" };
    judged.segments.forEach((seg) => {
      lines.push(`第${seg.index + 1}段（${names[seg.tactic] || seg.tactic}）：${seg.ok ? "跑开了" : "被压住了"}（${seg.delta >= 0 ? "+" : ""}${seg.delta} 分）`);
    });
    if ((state.flags || []).includes("paoma_prep_meiduo_done")) lines.push("梅朵赛前带你认过弯道暗桩，首段心里有底。");
  }
  return lines.join("\n");
}

// —— 围观下注：每场每天一注，当场开奖 ——
export function placeBet(state, contestId, bettorName, bet, dayIdx) {
  const contest = FESTIVAL_CONTESTS[contestId];
  if (!contest) return noOp();
  const refuseBet = paomaPhaseRefuse(state);
  if (refuseBet) return err(refuseBet);
  if (!Number.isFinite(bet) || bet <= 0) return err("注额无效。");
  if (bet > 50) return err("庄家怕惹事，一注至多五十两。");
  if (!isContestOpen(contest, hourOf(state))) return err(`${contest.title}未开场，庄家还没支摊。`);
  const day = dayOf(state, dayIdx);
  const flag = contestFlag(contestId, "bet", day);
  const flags = state.flags || [];
  if (flags.includes(flag)) return err(`今日${contest.title}的注已下过。`);
  if (!(contest.bettors || []).some((b) => b.name === bettorName)) return noOp();
  if ((state.char?.money || 0) < bet) return err("银子不够下注。");

  const { winner, win, payout } = resolveBet(contest, bettorName, bet);
  const changes = {
    flags: [...flags, flag],
    char: { ...state.char, money: (state.char.money || 0) - bet + payout },
  };
  const logs = [{
    t: "sys",
    text: `  【下注】押「${bettorName}」${bet} 两——${winner}夺魁，${win ? `你赢了 ${payout} 两` : "注金打了水漂"}。`,
  }];
  return {
    changes, logs,
    settle: `${contest.title}散场，${winner}夺了魁${win ? "，你押对了人" : "，你押的人没能跑赢"}`,
  };
}

// —— 女伴同游（#752 U9 叙事先行）：好感 ≥60，一天一人。预制 narrator 句已剥除——
// 玩家看到的同游正文由 festival.beat AI 现写，facts 只作提示词；AI 失败不置旗不加好感。
export function probeInviteCompanion(state, name, dayIdx) {
  const companion = FESTIVAL_COMPANIONS.find((c) => c.name === name);
  if (!companion) return { pass: false, refuse: null, missing: true };
  const refuseInvite = paomaPhaseRefuse(state);
  if (refuseInvite) return { pass: false, refuse: refuseInvite };
  if (companion.requiresFlag && !(state.flags || []).includes(companion.requiresFlag)) {
    return { pass: false, refuse: "她眼下还不是能邀来同游的样子。" };
  }
  const day = dayOf(state, dayIdx);
  const flags = state.flags || [];
  if (flags.includes(companionFlag(name, day))) return { pass: false, refuse: "今日已经邀过她了。" };
  if (flags.some((f) => f.startsWith(`festival_companion_${day}_`))) return { pass: false, refuse: "今日已有人伴游，不能贪多。" };
  const hit = resolveFestivalNpc(companion.npcId);
  const canonName = hit?.name || name;
  const favor = favorOf(state, canonName);
  if (favor < FESTIVAL_COMPANION_FAVOR) return { pass: false, refuse: `${name}与你交情尚浅（好感 ${favor}），未必肯同游。` };
  // forbidden 口径：intimacy 禁亲之人不同游（沿用现有 intimacyGate，不另起名单）。
  if (hit?.npc && intimacyGate(hit.npc, favor).forbidden) return { pass: false, refuse: `${name}避男女之嫌，不肯同游。` };
  // 珍珠化形后还须是玩家在队伙伴才邀得动。
  if (companion.npcId === "resident_pearl") {
    // 留守外地的珍珠邀不动：unlocked 但 stationed 非空=人在别处（Review 实证）。
    const pearlState = state.companionState?.pearl;
    const recruited = pearlState?.unlocked && !pearlState?.stationed;
    const partyNames = (state.party || state.companions || []).map((c) => c?.name || c);
    if (!recruited && !partyNames.some((n) => ["珍珠", "夏明珠", "哈瓦夏日"].includes(n))) {
      return { pass: false, refuse: "珍珠不在身边，邀不到她。" };
    }
  }
  return { pass: true, day, companion, favor, canonName };
}

export function settleInviteCompanion(state, name, dayIdx) {
  const probe = probeInviteCompanion(state, name, dayIdx);
  if (!probe.pass) return { changes: {}, logs: probe.refuse ? [{ t: "err", text: `  ${probe.refuse}` }] : [] };
  const { day, companion } = probe;
  const flags = state.flags || [];
  const changes = {
    flags: [...flags, companionFlag(name, day)],
    time: (state.time || 0) + 1,
  };
  const fc = favorChangeByNpcId(state, changes, companion.npcId, 5);
  const finalValue = fc?.finalValue ?? favorOf(state, probe.canonName || name);
  const maskedNote = companion.masked ? "她以巾纱遮面，混在人堆里" : "与你并肩入市";
  return {
    changes,
    logs: [{ t: "sys", text: `  【同游】${name}应了你的邀约。（好感 +5 → ${finalValue}）` }],
    facts: [
      `事件：跑马大会同游`,
      `${name}应了玩家的邀约，${maskedNote}，一道逛集市。`,
      companion.note ? `其人：${companion.note}` : "",
      `好感 +5（现 ${finalValue}）`,
    ].filter(Boolean).join("\n"),
  };
}

// —— 夜晚剧情（#752 U9）：戌亥之交（19–22时），须当日已同游。手写成品句全废——
// NIGHT_SCENE_PROMPTS 每人一行「面具」主题只作提示词，正文 AI 现写；
// AI 失败/空正文不加好感、不写 nightDoneFlag（narrateFestivalBeat 编排）。
export function probeNightTogether(state, name, dayIdx) {
  if (!NIGHT_SCENE_PROMPTS[name]) return { pass: false, refuse: null, missing: true };
  const refuseNight = paomaPhaseRefuse(state);
  if (refuseNight) return { pass: false, refuse: refuseNight };
  const day = dayOf(state, dayIdx);
  const flags = state.flags || [];
  if (!isNightTalkHour(hourOf(state))) return { pass: false, refuse: "夜话要等戌亥之交（十九至二十二时）。" };
  if (!flags.includes(companionFlag(name, day))) return { pass: false, refuse: "白日里没同游，夜里不便相寻。" };
  const nightHit = resolveFestivalNpc(FESTIVAL_COMPANIONS.find((c) => c.name === name)?.npcId);
  if (nightHit?.npc && intimacyGate(nightHit.npc, favorOf(state, nightHit.name)).forbidden) {
    return { pass: false, refuse: `${name}避男女之嫌，夜话不便。` };
  }
  if (flags.includes(nightDoneFlag(name, day))) return { pass: false, refuse: "今夜已叙过，且让她安歇。" };
  return { pass: true, day };
}

export function settleNightTogether(state, name, dayIdx) {
  const probe = probeNightTogether(state, name, dayIdx);
  if (!probe.pass) return { changes: {}, logs: probe.refuse ? [{ t: "err", text: `  ${probe.refuse}` }] : [] };
  const { day } = probe;
  const flags = state.flags || [];
  const changes = {
    flags: [...flags, nightDoneFlag(name, day)],
    time: (state.time || 0) + 1,
  };
  const nightCompanion = FESTIVAL_COMPANIONS.find((c) => c.name === name);
  const fc = favorChangeByNpcId(state, changes, nightCompanion?.npcId, 10);
  const finalValue = fc?.finalValue ?? (favorOf(state, name) + 10);
  return {
    changes,
    logs: [{ t: "affection", text: `  💗 ${name} 好感度 +10（→ ${finalValue}）` }],
    facts: [
      `事件：跑马大会夜话`,
      `入夜，玩家与${name}独处叙话。`,
      `提示（面具主题，只作素材不得照抄）：${NIGHT_SCENE_PROMPTS[name]}`,
      `好感 +10（现 ${finalValue}）`,
    ].join("\n"),
  };
}

// —— 子夜之变：子时（23时）随机一事，一生只来一回 ——
export function pendingMidnightEvent(state) {
  if (getPaomaCycleInfo(state?.time).phase !== "active") return null;
  const flags = state.flags || [];
  if (flags.includes(MIDNIGHT_FLAG)) return null;
  if (state.questProgress?.paoma_ziye?.status === "completed") return null;
  if (!isMidnightHour(hourOf(state))) return null;
  return pickMidnightEvent();
}

// 袖手旁观（避让）：直接推进 paoma_ziye 的 yield 分支。
export function resolveMidnightYield(state) {
  const flags = state.flags || [];
  const quest = QUCUO_QUESTS.find((q) => q.id === "paoma_ziye");
  if (!quest || flags.includes(MIDNIGHT_FLAG)) return noOp();
  const changes = { flags: [...flags, MIDNIGHT_FLAG] };
  mergeChanges(changes, forceAdvanceQuest(state, quest, "paoma_ziye_yield", Date.now()).changes);
  return {
    changes,
    logs: [{ t: "sys", text: "  【子夜之变】你没有出手。变故平息后，看热闹的人还在谈论谁没有露面。" }],
    settle: "子夜变故当头，你袖手旁观，写清人群散去后主角心里那点什么滋味",
  };
}

export { MIDNIGHT_EVENTS };
