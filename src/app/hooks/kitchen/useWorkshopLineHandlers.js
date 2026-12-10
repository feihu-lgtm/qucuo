// 工坊线独立处理器（起灶统一 W2-5 / QZ-8.5）：
//   开槽下料（含营业禁下料闸：只经 stoveSessionView 读营业态，service === "open" 一律拒收）、
//   节拍照料、运功催熟、说书人动态起名（含纯规则离线兜底）、起收成货与清槽。
import { useCallback, useMemo } from "react";
import { featureCtx } from "../../runtime/gameRuntime.js";
import { gameStore, getGameEpoch, isGameEpochStale } from "../../../store/gameStore.js";
import { applyResult } from "../../../features/run.js";
import { stoveSessionView } from "../../../store/kitchen/stoveSessionView.js";
import { askStoryteller, hasApiKey } from "../../../engine/ports/storyteller.js";
import { readWorkshop } from "../../../domain/rules/kitchen/qizaoLedger.js";
import { neigongOf } from "../../../domain/rules/kitchen/cellarBrewing.js";
import { aggregateCulinaryArtCookMods } from "../../../domain/rules/kitchen/culinaryManuals.js";
import { craftOf } from "../../../domain/rules/kitchen/workshopCatalog.js";
import {
  buildAiNamingProtocolRequest,
  computeWorkshopScore,
  parseAiNamingProtocolResponse,
} from "../../../domain/rules/kitchen/workshopProtocol.js";
import {
  applyAiNamingToSlot,
  probeWorkshopHarvest,
  settleWorkshopCancel,
  settleWorkshopChannelNeigong,
  settleWorkshopHarvest,
  settleWorkshopStart,
  settleWorkshopTend,
  slotBeatStatus,
} from "../../../domain/rules/kitchen/workshopRules.js";
import { itemTier, tierNameOf, tierOfQuality } from "../../../domain/data/items/tierNames.js";

export const WORKSHOP_SERVICE_OPEN_REASON = "营业中不可在工坊下料，请先打烊后再开槽";

export function isWorkshopStartBlockedByService(state) {
  return stoveSessionView(state).service === "open";
}

function buildStorytellerNamingPrompts(req) {
  const mats = (req.materials || []).map((m) => `${m.name}（${tierNameOf("ingredient", tierOfQuality(m.quality))}·${m.zone}）`).join("、") || "无";
  const classic = req.cellarRecipeMatch
    ? `命中酒窖古方「${req.cellarRecipeMatch.canonicalResult}」${req.cellarRecipeMatch.adjuncts?.length ? `，另添辅料：${req.cellarRecipeMatch.adjuncts.join("、")}` : "（纯正古方）"}`
    : "自由下料手作";
  const sys = [
    "你是曲措乡溪边小屋的说书人，为刚成活的工坊手作起名、定星并写一句简短品评。",
    "严格只输出一段合法 JSON，不要输出任何额外解释或代码块以外的文字。",
    '格式：{"name":"成品名(2~14字)","stars":整数,"tastingNote":"品评(最多60字，不用年龄词)","flavorTags":["风味词1","风味词2"]}',
    `stars 必须落在 [${req.deterministicAnchor.minStars}, ${req.deterministicAnchor.maxStars}] 区间内，贴合客观底分。`,
  ].join("\n");
  const user = [
    `工坊：${req.workshopName}｜工艺：${req.craftName}`,
    `投料：${mats}`,
    `古方：${classic}`,
    `节拍：完成 ${req.rhythmSummary.beatsDone}/${req.rhythmSummary.targetBeats} 拍，照料命中 ${req.rhythmSummary.rhythmHits} 次${req.rhythmSummary.neigongBoosted ? "，内功催成" : ""}`,
    `客观锚点：${req.deterministicAnchor.score} 分，基准 ${req.deterministicAnchor.baseStars} 星（允许 ${req.deterministicAnchor.minStars}~${req.deterministicAnchor.maxStars} 星），兜底名「${req.deterministicAnchor.fallbackName}」`,
  ].join("\n");
  return { sys, user };
}

export async function requestWorkshopAiNaming(
  state,
  slotId,
  { ask = askStoryteller, canAsk = hasApiKey } = {},
) {
  const slot = readWorkshop(state?.varTree).slots.find((s) => s.id === slotId);
  if (!slot) return null;

  const craft = craftOf(slot.craftId);
  const st = slotBeatStatus(slot);
  const mods = aggregateCulinaryArtCookMods(state?.varTree);
  const scoreCard = computeWorkshopScore({
    craft,
    fitScore: slot.fitScore,
    neigong: Math.max(slot.neigong || 0, neigongOf(state)),
    rhythmHits: slot.rhythmHits,
    agingBonus: st.agingBonus,
    cellarMatch: slot.cellarMatch,
    brewQualityMod: slot.workshopId === "cellar" ? (mods.brewQuality || 0) : 0,
  });
  const req = buildAiNamingProtocolRequest(slot, { scoreCard, cellarMatch: slot.cellarMatch });
  const anchor = req.deterministicAnchor;

  let canCall = false;
  try {
    canCall = Boolean(typeof canAsk === "function" ? canAsk() : canAsk);
  } catch {
    canCall = false;
  }

  if (!canCall || typeof ask !== "function") {
    return {
      ok: true,
      source: "fallback",
      name: anchor.fallbackName,
      stars: anchor.baseStars,
      quality: anchor.quality,
      tastingNote: "",
      flavorTags: [],
      errors: [],
    };
  }

  const { sys, user } = buildStorytellerNamingPrompts(req);
  let raw = null;
  try {
    raw = await ask(sys, user, { callLabel: "工坊起名定星", maxTokens: 320, warmth: 0.2 });
  } catch {
    raw = null;
  }
  return parseAiNamingProtocolResponse(raw, anchor);
}

export function createWorkshopLineHandlers({
  getState = () => gameStore.getState(),
  dispatch = (result, meta) => applyResult(featureCtx(), result, meta),
  ask = askStoryteller,
  canAsk = hasApiKey,
  getEpoch = getGameEpoch,
  isEpochStale = isGameEpochStale,
} = {}) {
  const handleWorkshopStart = (payload = {}) => {
    const state = getState();
    if (isWorkshopStartBlockedByService(state)) {
      dispatch(
        { changes: {}, logs: [{ t: "sys", text: `  ${WORKSHOP_SERVICE_OPEN_REASON}。` }] },
        { feature: "kitchen.workshop.startBlocked" },
      );
      return { blocked: true, reason: WORKSHOP_SERVICE_OPEN_REASON, slot: null };
    }
    const result = settleWorkshopStart(state, payload);
    dispatch(result, { feature: "kitchen.workshop.start" });
    return result;
  };

  const handleWorkshopTend = ({ slotId } = {}) => {
    const result = settleWorkshopTend(getState(), { slotId });
    dispatch(result, { feature: "kitchen.workshop.tend" });
    return result;
  };

  const handleWorkshopChannel = ({ slotId } = {}) => {
    const result = settleWorkshopChannelNeigong(getState(), { slotId });
    dispatch(result, { feature: "kitchen.workshop.channel" });
    return result;
  };

  const handleWorkshopName = async ({ slotId } = {}) => {
    const startState = getState();
    const epoch = getEpoch();
    const naming = await requestWorkshopAiNaming(startState, slotId, { ask, canAsk });
    if (!naming || isEpochStale(epoch)) return null;

    const latest = getState();
    const exists = readWorkshop(latest?.varTree).slots.some((s) => s.id === slotId);
    if (!exists) return null;

    const rawForSlot = naming.source === "ai" ? naming : null;
    const tag = naming.source === "ai" ? "说书人起名" : "工坊定名";
    const noteSuffix = naming.tastingNote ? `——${naming.tastingNote}` : "";
    dispatch(
      {
        changes: {
          varTree: (prev) => applyAiNamingToSlot(prev, slotId, rawForSlot, latest).varTree,
        },
        logs: [{ t: "sys", text: `  ${tag}：「${naming.name}」（${naming.stars}星·${itemTier(naming).name}）${noteSuffix}` }],
      },
      { feature: "kitchen.workshop.name" },
    );
    return naming;
  };

  const handleWorkshopHarvest = async ({ slotId, useAiNaming = true } = {}) => {
    const startState = getState();
    const probe = probeWorkshopHarvest(startState, { slotId });
    if (!probe.pass) {
      const refused = { changes: {}, logs: [{ t: "sys", text: `  ${probe.refuse}` }], product: null };
      dispatch(refused, { feature: "kitchen.workshop.harvest" });
      return refused;
    }

    const slot = readWorkshop(startState?.varTree).slots.find((s) => s.id === slotId);
    const epoch = getEpoch();
    let aiResponse = slot?.aiNaming || null;
    if (!aiResponse && useAiNaming) {
      aiResponse = await requestWorkshopAiNaming(startState, slotId, { ask, canAsk });
      if (isEpochStale(epoch)) return null;
    }

    const latest = getState();
    const result = settleWorkshopHarvest(latest, {
      slotId,
      aiResponse: aiResponse?.source === "ai" ? aiResponse : null,
    });
    dispatch(result, { feature: "kitchen.workshop.harvest" });
    return result;
  };

  const handleWorkshopCancel = ({ slotId } = {}) => {
    const result = settleWorkshopCancel(getState(), { slotId });
    dispatch(result, { feature: "kitchen.workshop.cancel" });
    return result;
  };

  return {
    handleWorkshopStart,
    handleWorkshopTend,
    handleWorkshopChannel,
    handleWorkshopName,
    handleWorkshopHarvest,
    handleWorkshopCancel,
  };
}

export function useWorkshopLineHandlers() {
  const api = useMemo(() => createWorkshopLineHandlers(), []);
  const handleWorkshopStart = useCallback((payload) => api.handleWorkshopStart(payload), [api]);
  const handleWorkshopTend = useCallback((payload) => api.handleWorkshopTend(payload), [api]);
  const handleWorkshopChannel = useCallback((payload) => api.handleWorkshopChannel(payload), [api]);
  const handleWorkshopName = useCallback((payload) => api.handleWorkshopName(payload), [api]);
  const handleWorkshopHarvest = useCallback((payload) => api.handleWorkshopHarvest(payload), [api]);
  const handleWorkshopCancel = useCallback((payload) => api.handleWorkshopCancel(payload), [api]);

  return useMemo(() => ({
    handleWorkshopStart,
    handleWorkshopTend,
    handleWorkshopChannel,
    handleWorkshopName,
    handleWorkshopHarvest,
    handleWorkshopCancel,
  }), [
    handleWorkshopStart,
    handleWorkshopTend,
    handleWorkshopChannel,
    handleWorkshopName,
    handleWorkshopHarvest,
    handleWorkshopCancel,
  ]);
}
