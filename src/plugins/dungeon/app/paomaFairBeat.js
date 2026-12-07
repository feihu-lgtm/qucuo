// PAOMA-5a 跑马会期副本叙事先行：复用既有 festival.beat 提示词（不新增 AI 入口），
// 序：probe 纯探闸 → undo 快照 → withAI → isStale/换房守卫 → 最新状态重裁 settle → applyResult。
// AI 失败/空正文零落账，stale/换房整条丢弃（与 weddingBeat/festivalBeat 同律）。
import { narrateBeat } from "../../../app/hooks/narrativeBeat.js";
import { applyResult } from "../../../features/run.js";
import { featureCtx } from "../../../app/runtime/gameRuntime.js";
import { gameStore } from "../../../store/gameStore.js";
import { withAI } from "../../../engine/ports/withAI.js";
import { createWebAi } from "../../../engine/ports/ai.js";
import { sessionUiStore } from "../../../store/sessionUiStore.js";
import {
  probeFairEnter, settleFairEnter,
  probeFairMove, settleFairMove,
  probeFairRite, settleFairRite,
  probeFairAct, settleFairAct,
} from "../features/paomaFair.js";
import {
  probePaomaOrganizerSetup, settlePaomaOrganizerSetup,
  probePaomaOrganizerVendors, settlePaomaOrganizerVendors,
} from "../features/paomaOrganizer.js";
import { probeAnnualClaim, settleAnnualClaim } from "../features/paomaAnnualClaim.js";

const webAi = createWebAi();
const inFlight = new Set();

const PROBES = {
  enter: probeFairEnter, move: probeFairMove, rite: probeFairRite, act: probeFairAct,
  organizerSetup: probePaomaOrganizerSetup, organizerVendors: probePaomaOrganizerVendors,
  annualClaim: probeAnnualClaim,
};
const SETTLES = {
  enter: settleFairEnter, move: settleFairMove, rite: settleFairRite, act: settleFairAct,
  organizerSetup: settlePaomaOrganizerSetup, organizerVendors: settlePaomaOrganizerVendors,
  annualClaim: settleAnnualClaim,
};
const SCENES = {
  enter: "后山平台·跑马会期·进场",
  move: "后山平台·跑马会期·会场",
  rite: "后山平台·跑马会期·仪程",
  act: "后山平台·跑马会期·分区",
  organizerSetup: "后山平台·跑马会首大帐·定后台",
  organizerVendors: "后山平台·跑马会首大帐·招商唱账",
  annualClaim: "鱼定土司府·颁跑马联赛年度总魁",
};

// kind: enter/move/rite/act/organizerSetup/organizerVendors/annualClaim（G3 本人到鱼定土司府领年度总魁）；
// payload: { entrance } / { dir } / { riteId } / { act } / { config } / { monthIndex? }
export async function narratePaomaFairBeat({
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
  const probe = PROBES[kind];
  const settle = SETTLES[kind];
  if (!probe) return { ok: false };
  // 会期内同一时刻只许一件在飞：移动/仪程都耗时，连点双扣会让时辰与落脚错位。
  if (inFlight.has("fair")) return { ok: false, inFlight: true };
  inFlight.add("fair");
  try {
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
        if (!Object.keys(out.changes || {}).length) return { changes: {}, refuse: out.logs?.[0]?.text };
        return { changes: out.changes, facts: out.facts };
      },
      narrate: async (pre) => {
        const beat = { scene: SCENES[kind], npcName: null, prompt: pre.facts || "" };
        const out = narrateOverride
          ? await narrateOverride(beat)
          : await withAI("festival.beat", { beat }, { ai, apiCfg, isStale, throwOnError: false });
        const text = String(out?.text || "").trim();
        const latest = gameStore.getState();
        if (isStale?.() || !latest?.room || (roomName && latest.room.name !== roomName)) return { drop: true };
        if (!out?.ok || !text) return { ok: false };
        log([{ t: "narrator", text: `  ${text}` }]);
        return { ok: true };
      },
      failText: "  会场人潮嘈杂，这事没能成——什么都没发生。",
      notYetText: "  眼下办不了这件事。",
      apply: () => {
        const out = settle(gameStore.getState(), payload);
        if (Object.keys(out.changes || {}).length) applyResult(featureCtx(), { changes: out.changes, logs: out.logs });
      },
    });
  } finally {
    inFlight.delete("fair");
  }
}
