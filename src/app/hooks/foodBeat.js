// COOK-9a 食业网「叙事先行」——走公共通道 narrativeBeat.narrateBeat，与跑马大会同构不另起。
// 序：probe 纯探闸 → undo 快照 → withAI("food.beat") 写正文 → isStale/换房守卫 → 最新状态重裁 settle → applyResult 落账。
// AI 失败/空正文零落账（不收徒、不扣本金、不移锅、不入银两）；同一 beat 飞行锁防连点双扣。
import { narrateBeat } from "./narrativeBeat.js";
import { applyResult } from "../../features/run.js";
import { featureCtx } from "../runtime/gameRuntime.js";
import { gameStore } from "../../store/gameStore.js";
import { withAI } from "../../engine/ports/withAI.js";
import { createWebAi } from "../../engine/ports/ai.js";
import { sessionUiStore } from "../../store/sessionUiStore.js";
import {
  probeRecruit, settleRecruit, probeTrain, settleTrain, probeOpenShop, settleOpenShop,
  probeReclaimPot, settleReclaimPot, probeCollect, settleCollect, probeDelegate, settleDelegate,
} from "../../features/buildings/foodNetwork.js";
import {
  probeErrandTake, settleErrandTake, probeErrandDeliver, settleErrandDeliver, probeErrandReport, settleErrandReport,
} from "../../features/buildings/chefErrand.js";
import { probeFireside, settleFireside } from "../../store/kitchenView.js";
import { dailyShopDayKey } from "../../domain/rules/npc/dailyShop.js";

const webAi = createWebAi();
const inFlight = new Set();

const PROBES = {
  recruit: (s, p) => probeRecruit(s, p.npcId),
  train: (s, p) => probeTrain(s, p.npcId, p.mode, p.recipeName),
  open: (s, p) => probeOpenShop(s, p),
  reclaim: (s, p) => probeReclaimPot(s, p.potName),
  collect: (s) => probeCollect(s),
  delegate: (s, p) => probeDelegate(s, p.budget),
  errandTake: (s, p) => probeErrandTake(s, p.errandId),
  errandDeliver: (s, p) => probeErrandDeliver(s, { delegate: p.delegate === true, picks: p.picks }),
  errandReport: (s) => probeErrandReport(s),
  fireside: (s, p) => probeFireside(s, { guests: p.guests, dayKey: p.dayKey }),
};
const SETTLES = {
  recruit: (s, p) => settleRecruit(s, p.npcId),
  train: (s, p) => settleTrain(s, p.npcId, p.mode, p.recipeName),
  open: (s, p) => settleOpenShop(s, p),
  reclaim: (s, p) => settleReclaimPot(s, p.potName),
  collect: (s) => settleCollect(s),
  delegate: (s, p) => settleDelegate(s, p.budget),
  errandTake: (s, p) => settleErrandTake(s, p.errandId),
  errandDeliver: (s, p) => settleErrandDeliver(s, { delegate: p.delegate === true, picks: p.picks }),
  errandReport: (s) => settleErrandReport(s),
  fireside: (s, p) => settleFireside(s, { guests: p.guests, dayKey: p.dayKey }),
};
const SCENES = { recruit: "收徒", train: "灶边带徒", open: "盘店开分号", reclaim: "分号收锅", collect: "分号结账", delegate: "托同伴代厨补料",
  errandTake: "请厨接单", errandDeliver: "请厨上席", errandReport: "请厨复命", fireside: "打烊围炉夜话" };

export async function narrateFoodBeat({
  kind, payload = {}, addLog, captureUndo, roomName,
  ai = webAi, apiCfg = sessionUiStore.getState().apiCfg, isStale, narrateOverride,
}) {
  if (!PROBES[kind]) return { ok: false };
  // 夜话黑市秘货与货郎暗格同一日键：发起时定一次，前后两次裁决同口径
  if (kind === "fireside" && !payload.dayKey) payload = { ...payload, dayKey: dailyShopDayKey() };
  const key = `${kind}|${Math.floor((gameStore.getState().time || 0) / 24)}`;
  if (inFlight.has(key)) return { ok: false, inFlight: true };
  inFlight.add(key);
  const log = addLog || ((lines) => applyResult(featureCtx(), { logs: lines }));
  try {
    return await narrateBeat({
      addLog: log,
      pureNarration: true,
      captureUndo,
      adjudicate: () => {
        const p = PROBES[kind](gameStore.getState(), payload);
        if (!p.pass) return { changes: {}, refuse: p.refuse };
        const out = SETTLES[kind](gameStore.getState(), payload);
        if (!Object.keys(out.changes || {}).length) return { changes: {}, refuse: out.logs?.[0]?.text };
        return { changes: out.changes, facts: out.facts };
      },
      narrate: async (pre) => {
        const beat = { scene: SCENES[kind], prompt: pre.facts || "" };
        const out = narrateOverride
          ? await narrateOverride(beat)
          : await withAI("food.beat", { beat }, { ai, apiCfg, isStale, throwOnError: false });
        const text = String(out?.text || "").trim();
        const latest = gameStore.getState();
        if (isStale?.() || !latest?.room || (roomName && latest.room.name !== roomName)) return { drop: true };
        if (payload.innerRoomName && latest.innerRoomName !== payload.innerRoomName) return { drop: true };
        if (!out?.ok || !text) return { ok: false };
        log([{ t: "narrator", text: `  ${text}` }]);
        return { ok: true };
      },
      failText: "  一时人声嘈杂，这事没能谈成——什么都没发生。",
      notYetText: "  眼下办不了这件事。",
      apply: () => {
        const out = SETTLES[kind](gameStore.getState(), payload);
        if (Object.keys(out.changes || {}).length) applyResult(featureCtx(), { changes: out.changes, logs: out.logs });
      },
    });
  } finally {
    inFlight.delete(key);
  }
}
