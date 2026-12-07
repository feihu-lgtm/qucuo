// FEAST-2 PR-B 红事变体「叙事先行」——与 weddingBeat 同模（公共通道 narrativeBeat）。
// 序：probe 纯探闸 → undo 快照 → withAI("wedding.beat") 写正文（提示词同模复用，
// 事实种子里场景已写明变体）→ isStale/换房守卫 → 最新状态重裁 settle → applyResult。
// AI 失败/空正文零落账。一次行动只办一件（仪程/文解/武解/登台各自独立 beat）。
import { narrateBeat } from "../../../app/hooks/narrativeBeat.js";
import { applyResult } from "../../../features/run.js";
import { featureCtx } from "../../../app/runtime/gameRuntime.js";
import { gameStore } from "../../../store/gameStore.js";
import { withAI } from "../../../engine/ports/withAI.js";
import { createWebAi } from "../../../engine/ports/ai.js";
import { sessionUiStore } from "../../../store/sessionUiStore.js";
import {
  probeVariantRite, settleVariantRite,
  probeClimaxTalk, settleClimaxTalk,
  probeClimaxFight, settleClimaxFight,
  probeBiwuChallenge, settleBiwuChallenge,
  probeOrganizerSetup, settleOrganizerSetup,
  probeOrganizerVendors, settleOrganizerVendors,
} from "../features/feastVariant.js";
import {
  probeFuneralMourn, settleFuneralMourn,
  probeInheritance, settleInheritance,
  probeFuneralFeudFight, settleFuneralFeudFight,
} from "../features/funeralFeud.js";

const webAi = createWebAi();
const inFlightBeats = new Set();

const PROBES = {
  rite: (state, p) => probeVariantRite(state, p),
  climaxTalk: (state, p) => probeClimaxTalk(state, p),
  climaxFight: (state, p) => probeClimaxFight(state, p),
  biwu: (state, p) => probeBiwuChallenge(state, p),
  organizerSetup: (state, p) => probeOrganizerSetup(state, p),
  organizerVendors: (state, p) => probeOrganizerVendors(state, p),
  funeralMourn: (state, p) => probeFuneralMourn(state, p),
  inheritance: (state, p) => probeInheritance(state, p),
  feudFight: (state, p) => probeFuneralFeudFight(state, p),
};
const SETTLES = {
  rite: (state, p) => settleVariantRite(state, p),
  climaxTalk: (state, p) => settleClimaxTalk(state, p),
  climaxFight: (state, p) => settleClimaxFight(state, p),
  biwu: (state, p) => settleBiwuChallenge(state, p),
  organizerSetup: (state, p) => settleOrganizerSetup(state, p),
  organizerVendors: (state, p) => settleOrganizerVendors(state, p),
  funeralMourn: (state, p) => settleFuneralMourn(state, p),
  inheritance: (state, p) => settleInheritance(state, p),
  feudFight: (state, p) => settleFuneralFeudFight(state, p),
};

// kind: rite/climaxTalk/climaxFight/biwu；payload: { id, riteId? }
export async function narrateFeastVariantBeat({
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
  const key = ["variant", kind, payload.id || "", payload.riteId || ""].join("|");
  if (inFlightBeats.has(key)) return { ok: false, inFlight: true };
  inFlightBeats.add(key);
  try {
    const probe = PROBES[kind];
    const settle = SETTLES[kind];
    if (!probe || !settle) return { ok: false };
    const log = addLog || ((lines) => applyResult(featureCtx(), { logs: lines }));
    return await narrateBeat({
      addLog: log,
      pureNarration: true,
      captureUndo,
      adjudicate: () => {
        const state = gameStore.getState();
        const p = probe(state, payload);
        if (!p.pass) return { changes: {}, refuse: p.refuse };
        const out = settle(state, payload);
        if (!Object.keys(out.changes || {}).length) return { changes: {}, refuse: "眼下办不了这件事" };
        return { changes: out.changes, facts: out.facts };
      },
      narrate: async (pre) => {
        const beat = {
          scene: gameStore.getState().room?.name || "",
          prompt: pre.facts || "",
        };
        const out = narrateOverride
          ? await narrateOverride(beat)
          : await withAI("wedding.beat", { beat }, { ai, apiCfg, isStale, throwOnError: false });
        const text = String(out?.text || "").trim();
        const latest = gameStore.getState();
        if (isStale?.() || !latest?.room || (roomName && latest.room.name !== roomName)) return { drop: true };
        if (!out?.ok || !text) return { ok: false };
        log([{ t: "narrator", text: `  ${text}` }]);
        return { ok: true };
      },
      failText: "  一时人声嘈杂，这事没能办成——什么都没发生。",
      notYetText: "  眼下办不了这件事。",
      apply: () => {
        const out = settle(gameStore.getState(), payload);
        if (Object.keys(out.changes || {}).length) {
          applyResult(featureCtx(), { changes: out.changes, logs: out.logs });
        }
      },
    });
  } finally {
    inFlightBeats.delete(key);
  }
}
