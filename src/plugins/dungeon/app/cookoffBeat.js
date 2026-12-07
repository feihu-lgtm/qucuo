// FEAST-6 PR-C 三城厨艺大赛呈菜「叙事先行」——与 feastVariantBeat 同模（公共通道 narrativeBeat）。
// 序：probe 纯探闸 → undo 快照 → withAI("wedding.beat") 写正文 → isStale/换房守卫 →
// 最新状态重裁 settle → applyResult。AI 失败/空正文零落账。
import { narrateBeat } from "../../../app/hooks/narrativeBeat.js";
import { applyResult } from "../../../features/run.js";
import { featureCtx } from "../../../app/runtime/gameRuntime.js";
import { gameStore } from "../../../store/gameStore.js";
import { withAI } from "../../../engine/ports/withAI.js";
import { createWebAi } from "../../../engine/ports/ai.js";
import { sessionUiStore } from "../../../store/sessionUiStore.js";
import { probeCookoffEntry, settleCookoffEntry } from "../features/cookoffContest.js";

const webAi = createWebAi();
const inFlightBeats = new Set();

// payload: { id }
export async function narrateCookoffBeat({
  payload = {},
  addLog,
  captureUndo,
  roomName,
  ai = webAi,
  apiCfg = sessionUiStore.getState().apiCfg,
  isStale,
  narrateOverride,
}) {
  const key = ["cookoff", payload.id || ""].join("|");
  if (inFlightBeats.has(key)) return { ok: false, inFlight: true };
  inFlightBeats.add(key);
  try {
    const log = addLog || ((lines) => applyResult(featureCtx(), { logs: lines }));
    return await narrateBeat({
      addLog: log,
      pureNarration: true,
      captureUndo,
      adjudicate: () => {
        const state = gameStore.getState();
        const p = probeCookoffEntry(state, payload);
        if (!p.pass) return { changes: {}, refuse: p.refuse };
        const out = settleCookoffEntry(state, payload);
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
      failText: "  灶台前一阵忙乱，这一呈没能评成——什么都没发生。",
      notYetText: "  眼下办不了这件事。",
      apply: () => {
        const out = settleCookoffEntry(gameStore.getState(), payload);
        if (Object.keys(out.changes || {}).length) {
          applyResult(featureCtx(), { changes: out.changes, logs: out.logs });
        }
      },
    });
  } finally {
    inFlightBeats.delete(key);
  }
}
