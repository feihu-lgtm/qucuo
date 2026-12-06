// 跑马大会「叙事先行」——走公共通道 narrativeBeat.narrateBeat，与地宫同套不另起（统一律）。
// 序：probe 纯探闸 → undo 快照 → withAI("festival.beat") 写正文 → isStale/换房守卫 →
// 最新状态重裁 settle → applyResult 落账。AI 失败/空正文零落账（不置旗、不加好感、不发赏），
// 切档/换房整条丢弃。同一 beat 飞行锁防连点双扣（Review 实证口径与 dungeonBeat 同）。
import { narrateBeat } from "./narrativeBeat.js";
import { applyResult } from "../../features/run.js";
import { featureCtx } from "../runtime/gameRuntime.js";
import { gameStore } from "../../store/gameStore.js";
import { withAI } from "../../engine/ports/withAI.js";
import { createWebAi } from "../../engine/ports/ai.js";
import { sessionUiStore } from "../../store/sessionUiStore.js";
import {
  probeEnterContest,
  settleEnterContest,
  probeInviteCompanion,
  settleInviteCompanion,
  probeNightTogether,
  settleNightTogether,
  probeMidnightChoice,
  settleMidnightChoice,
  probeBet,
  placeBet,
  judgeBet,
  probeIntel,
  settleIntel,
} from "../../features/festival/logic.js";
import {
  probeInnEvent,
  settleInnEvent,
  probeFeedHorse,
  settleFeedHorse,
  probeInnBath,
  settleInnBath,
} from "../../domain/rules/festival/paomaInn.js";
import { probeDope, settleDope, probeBank, settleBank, probeRumor, settleRumor } from "../../features/festival/paomaScheme.js";
import { probeMidnightResolve, settleMidnightResolve } from "../../features/festival/paomaMidnight.js";

const webAi = createWebAi();
const inFlightBeats = new Set();
const inFlightKinds = new Set();

// 跨路径竞态守卫（Review F1）：避让叙事在飞时，战斗路径必须拒开——
// 否则叙事先落账记了 yielded，决斗打赢也被当届防重拒掉，白挨 −15。
export function isFestivalKindInFlight(kind) {
  return inFlightKinds.has(kind);
}

const PROBES = {
  contest: (state, p) => probeEnterContest(state, p.contestId, undefined, p),
  invite: (state, p) => probeInviteCompanion(state, p.name),
  night: (state, p) => probeNightTogether(state, p.name),
  midnight: (state) => probeMidnightChoice(state),
  midnightResolve: (state, p) => probeMidnightResolve(state, p),
  innEvent: (state, p) => probeInnEvent(state, p),
  feed: (state) => probeFeedHorse(state),
  bath: (state) => probeInnBath(state),
  bet: (state, p) => probeBet(state, p.contestId, p.bettorName, p.bet),
  intel: (state, p) => probeIntel(state, p.contestId),
  dope: (state, p) => probeDope(state, p.npcId, p.itemName),
  bank: (state, p) => probeBank(state, p.contestId),
  rumor: (state, p) => probeRumor(state, p.contestId, p.npcId),
};
const SETTLES = {
  contest: (state, p) => settleEnterContest(state, p.contestId, { tactics: p.tactics, mode: p.mode, choices: p.choices, judged: p.judged }),
  invite: (state, p) => settleInviteCompanion(state, p.name),
  night: (state, p) => settleNightTogether(state, p.name),
  midnight: (state, p) => settleMidnightChoice(state, p),
  midnightResolve: (state, p) => settleMidnightResolve(state, p),
  innEvent: (state, p) => settleInnEvent(state, p),
  feed: (state) => settleFeedHorse(state),
  bath: (state) => settleInnBath(state),
  bet: (state, p) => placeBet(state, p.contestId, p.bettorName, p.bet, undefined, p.judged),
  intel: (state, p) => settleIntel(state, p.contestId),
  dope: (state, p) => settleDope(state, p.npcId, p.itemName),
  bank: (state, p) => settleBank(state, p.contestId),
  rumor: (state, p) => settleRumor(state, p.contestId, p.npcId),
};
const SCENES = {
  contest: "后山平台·跑马场",
  invite: "后山平台·集市外围",
  night: "后山平台·夜色",
  midnight: "后山平台·子夜",
  midnightResolve: "后山平台·子夜",
  innEvent: "后山平台·客栈",
  feed: "后山平台·马厩后帐",
  bath: "后山平台·暖汤浴阁",
  bet: "后山平台·跑马场盘口",
  intel: "后山平台·听墙角",
  dope: "后山平台·客栈后院大马厩",
  bank: "后山平台·跑马场庄口",
  rumor: "后山平台·放风声",
};

// kind: contest/invite/night；payload: { contestId, tactics } / { name }
// onNarrated: AI 正文落地回调（写进公屏叙事流），测试可注入 narrateOverride 接管 AI。
export async function narrateFestivalBeat({
  kind,
  payload = {},
  addLog,
  captureUndo,
  roomName,
  ai = webAi,
  apiCfg = sessionUiStore.getState().apiCfg,
  isStale,
  narrateOverride,
}) {
  const key = [kind, payload.contestId || payload.name || "", payload.npcId || "", Math.floor((gameStore.getState().time || 0) / 24)].join("|");
  if (inFlightBeats.has(key)) return { ok: false, inFlight: true };
  inFlightBeats.add(key);
  inFlightKinds.add(kind);
  try {
    return await narrateFestivalBeatInner({ kind, payload, addLog, captureUndo, roomName, ai, apiCfg, isStale, narrateOverride });
  } finally {
    inFlightBeats.delete(key);
    inFlightKinds.delete(kind);
  }
}

import { judgeContest } from "../../features/festival/logic.js";
const judgeContestOnce = (state, payload) => judgeContest(state, payload.contestId, { tactics: payload.tactics, mode: payload.mode, choices: payload.choices });
// 预裁一次、落账复用：参赛成绩与下注赛果都不在 apply 时重摇。
const JUDGES = {
  contest: judgeContestOnce,
  bet: (state, p) => judgeBet(state, p.contestId, p.bettorName, p.bet),
};

async function narrateFestivalBeatInner({ kind, payload, addLog, captureUndo, roomName, ai, apiCfg, isStale, narrateOverride }) {
  let preJudged = null;
  const probe = PROBES[kind];
  const settle = SETTLES[kind];
  const log = addLog || ((lines) => applyResult(featureCtx(), { logs: lines }));
  return narrateBeat({
    addLog: log,
    pureNarration: true,
    // F3：captureUndo 下传通道——AI 前捕点，失败/drop 由通道 discard，
    // 撤销后叙事与状态同回行动前（快照在叙事发表之前，不含正文）。
    captureUndo,
    adjudicate: () => {
      const state = gameStore.getState();
      const p = probe(state, payload);
      if (!p.pass) return { changes: {}, refuse: p.refuse };
      // 预裁一次算定：judged 成绩/胜负随 facts 进正文，apply 落账原样复用不重摇。
      // 重裁复用首裁：旧三项注表抽签带随机，二次抽会让正文赛果与落账对不上。
      const judged = JUDGES[kind] ? (preJudged ?? JUDGES[kind](state, payload)) : null;
      const out = settle(state, JUDGES[kind] ? { ...payload, judged } : payload);
      if (!Object.keys(out.changes || {}).length) return { changes: {}, refuse: out.logs?.[0]?.text };
      preJudged = judged;
      return { changes: out.changes, facts: out.facts };
    },
    narrate: async (pre) => {
      const before = gameStore.getState();
      const beat = {
        scene: SCENES[kind],
        npcName: payload.name || null,
        prompt: pre.facts || "",
      };
      const out = narrateOverride
        ? await narrateOverride(beat)
        : await withAI("festival.beat", { beat }, { ai, apiCfg, isStale, throwOnError: false });
      const text = String(out?.text || "").trim();
      const latest = gameStore.getState();
      // 换房/切档守卫：正文是写给当时那间房的，换了场景硬塞只会穿帮（dungeonBeat 同律）。
      // 内房也算换房——点火时 payload.innerRoomName 在场则比对，走到隔壁房整条丢弃（Review F4）。
      if (isStale?.() || !latest?.room || (roomName && latest.room.name !== roomName)) return { drop: true };
      if (payload.innerRoomName && latest.innerRoomName !== payload.innerRoomName) return { drop: true };
      if (!out?.ok || !text) return { ok: false };
      // 正文进公屏——这才是玩家看到的叙事；facts 提示词永不直接进正文。
      log([{ t: "narrator", text: `  ${text}` }]);
      return { ok: true };
    },
    failText: "  一时人潮嘈杂，这事没能成——什么都没发生。",
    notYetText: "  眼下办不了这件事。",
    apply: () => {
      // 落账只在此一处：最新状态重验闸（settle 内 probe 重跑），成绩复用预裁不重摇。
      const out = settle(gameStore.getState(), JUDGES[kind] ? { ...payload, judged: preJudged } : payload);
      if (Object.keys(out.changes || {}).length) {
        applyResult(featureCtx(), { changes: out.changes, logs: out.logs });
        if (out.duel) payload.onDuel?.(out.duel);
      }
    },
  });
}
