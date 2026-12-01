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
} from "../../features/festival/logic.js";

const webAi = createWebAi();
const inFlightBeats = new Set();

const PROBES = {
  contest: (state, p) => probeEnterContest(state, p.contestId),
  invite: (state, p) => probeInviteCompanion(state, p.name),
  night: (state, p) => probeNightTogether(state, p.name),
};
const SETTLES = {
  contest: (state, p) => settleEnterContest(state, p.contestId, { tactics: p.tactics }),
  invite: (state, p) => settleInviteCompanion(state, p.name),
  night: (state, p) => settleNightTogether(state, p.name),
};
const SCENES = {
  contest: "后山平台·跑马场",
  invite: "后山平台·集市外围",
  night: "后山平台·夜色",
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
  const key = [kind, payload.contestId || payload.name || "", Math.floor((gameStore.getState().time || 0) / 24)].join("|");
  if (inFlightBeats.has(key)) return { ok: false, inFlight: true };
  inFlightBeats.add(key);
  try {
    return await narrateFestivalBeatInner({ kind, payload, addLog, captureUndo, roomName, ai, apiCfg, isStale, narrateOverride });
  } finally {
    inFlightBeats.delete(key);
  }
}

async function narrateFestivalBeatInner({ kind, payload, addLog, captureUndo, roomName, ai, apiCfg, isStale, narrateOverride }) {
  const probe = PROBES[kind];
  const settle = SETTLES[kind];
  const log = addLog || ((lines) => applyResult(featureCtx(), { logs: lines }));
  return narrateBeat({
    addLog: log,
    captureUndo,
    adjudicate: () => {
      const state = gameStore.getState();
      const p = probe(state, payload);
      if (!p.pass) return { changes: {}, refuse: p.refuse };
      // 预裁落账形状：settle 真跑一遍拿 facts/changes 形状——种子化 rng 保前后一致。
      const out = settle(state, payload);
      if (!Object.keys(out.changes || {}).length) return { changes: {}, refuse: out.logs?.[0]?.text };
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
      if (isStale?.() || !latest?.room || (roomName && latest.room.name !== roomName)) return { drop: true };
      if (!out?.ok || !text) return { ok: false };
      // 正文进公屏——这才是玩家看到的叙事；facts 提示词永不直接进正文。
      log([{ t: "narrator", text: `  ${text}` }]);
      return { ok: true };
    },
    failText: "  一时人潮嘈杂，这事没能成——什么都没发生。",
    notYetText: "  眼下办不了这件事。",
    apply: () => {
      // 落账只在此一处：最新状态重裁 settle（闸在 probe 里再验一遍），成功才入 flags/好感/赏银。
      const out = settle(gameStore.getState(), payload);
      if (Object.keys(out.changes || {}).length) {
        applyResult(featureCtx(), { changes: out.changes, logs: out.logs });
      }
    },
  });
}
