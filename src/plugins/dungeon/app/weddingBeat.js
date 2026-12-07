// FEAST-2 喜事成亲「叙事先行」——走公共通道 narrativeBeat.narrateBeat，与节日/地宫同套不另起（统一律）。
// 序：probe 纯探闸 → undo 快照 → withAI("wedding.beat") 写正文 → isStale/换房守卫 →
// 最新状态重裁 settle → applyResult 落账。AI 失败/空正文零落账（不办仪程、不扣银、不扣气血），
// 切档/换房整条丢弃。一次行动只办一件（仪程/随礼/敬酒各自独立 beat）。
import { narrateBeat } from "../../../app/hooks/narrativeBeat.js";
import { applyResult } from "../../../features/run.js";
import { featureCtx } from "../../../app/runtime/gameRuntime.js";
import { gameStore } from "../../../store/gameStore.js";
import { withAI } from "../../../engine/ports/withAI.js";
import { createWebAi } from "../../../engine/ports/ai.js";
import { sessionUiStore } from "../../../store/sessionUiStore.js";
import {
  probeWeddingRite, settleWeddingRite,
  probeWeddingGift, settleWeddingGift,
  probeWeddingToast, settleWeddingToast,
} from "../features/weddingFeast.js";

const webAi = createWebAi();
const inFlightBeats = new Set();

const PROBES = {
  rite: (state, p) => probeWeddingRite(state, p),
  gift: (state, p) => probeWeddingGift(state, p),
  toast: (state, p) => probeWeddingToast(state, p),
};
const SETTLES = {
  rite: (state, p) => settleWeddingRite(state, p),
  gift: (state, p) => settleWeddingGift(state, { ...p, day: Math.floor((state.time || 0) / 24) }),
  toast: (state, p) => settleWeddingToast(state, { ...p, day: Math.floor((state.time || 0) / 24) }),
};

// kind: rite/gift/toast；payload: { id, riteId } / { id, amount } / { id, target }
export async function narrateWeddingBeat({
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
  const key = [kind, payload.id || "", payload.riteId || payload.target || payload.amount || ""].join("|");
  if (inFlightBeats.has(key)) return { ok: false, inFlight: true };
  inFlightBeats.add(key);
  try {
    const probe = PROBES[kind];
    const settle = SETTLES[kind];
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
        // 换房/切档守卫：正文是写给当时那场喜事的，换了场景硬塞只会穿帮（dungeonBeat 同律）。
        if (isStale?.() || !latest?.room || (roomName && latest.room.name !== roomName)) return { drop: true };
        if (!out?.ok || !text) return { ok: false };
        log([{ t: "narrator", text: `  ${text}` }]);
        return { ok: true };
      },
      failText: "  一时人声嘈杂，这事没能办成——什么都没发生。",
      notYetText: "  眼下办不了这件事。",
      apply: () => {
        // 落账只在此一处：最新状态重验闸（settle 内 probe 重跑），AI 失败不到这一步。
        const out = settle(gameStore.getState(), { ...payload, day: Math.floor((gameStore.getState().time || 0) / 24) });
        if (Object.keys(out.changes || {}).length) {
          applyResult(featureCtx(), { changes: out.changes, logs: out.logs });
        }
      },
    });
  } finally {
    inFlightBeats.delete(key);
  }
}
