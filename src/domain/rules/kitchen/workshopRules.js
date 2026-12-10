// 起灶统一 W1-G：五坊拍子节奏、内功加速、世界.工坊 slots 落账与收获纯规则（零 UI、零 IO）。
// 账本唯一归属：varTree.世界.工坊.slots（经 qizaoLedger.readWorkshop 读出，绝不碰其他轨道字段）。
import { readWorkshop } from "./qizaoLedger.js";
import { DISTILLER_ITEM, hasDistiller, neigongOf } from "./cellarBrewing.js";
import { aggregateCulinaryArtCookMods } from "./culinaryManuals.js";
import { dayOfTime } from "../economy/pouch.js";
import { homesteadHouseOf } from "../map/homestead.js";
import { makeNamedItem } from "../../data/items/catalog.js";
import { craftOf, workshopOf } from "./workshopCatalog.js";
import {
  buildAiNamingProtocolRequest,
  computeWorkshopScore,
  evaluateMaterialFit,
  fallbackProductName,
  matchCellarRecipeBonus,
  parseAiNamingProtocolResponse,
} from "./workshopProtocol.js";
import { itemTier } from "../../data/items/tierNames.js";

const REFUSE = (text) => Object.freeze({ pass: false, refuse: text });
const PASS = Object.freeze({ pass: true });
const itemName = (it) => (typeof it === "object" ? it?.name : String(it || ""));

export const NEIGONG_INSTANT_THRESHOLD = 50;
export const NEIGONG_SPEED_TIERS = Object.freeze([
  Object.freeze({ min: 95, beatCut: 3, scoreBonus: 12 }),
  Object.freeze({ min: 80, beatCut: 2, scoreBonus: 8 }),
  Object.freeze({ min: 50, beatCut: 1, scoreBonus: 4 }),
  Object.freeze({ min: 30, beatCut: 1, scoreBonus: 0, minBaseBeats: 3 }),
]);

// ── 地点与槽位上限 ───────────────────────────────────────────────────────
export function atWorkshop(state, workshopId) {
  const ws = workshopOf(workshopId);
  if (!ws) return false;
  const inner = state?.innerRoomName;
  const roomName = state?.room?.name;
  if (inner) return roomName === "鱼定村" && ws.rooms.includes(inner);
  return ws.rooms.includes(roomName) && homesteadHouseOf(roomName) === "溪边小屋";
}

export function workshopSlotCap(workshopId) {
  return workshopOf(workshopId)?.slotCap ?? 0;
}

export function slotsInWorkshop(varTree, workshopId) {
  return readWorkshop(varTree).slots.filter((s) => s.workshopId === workshopId);
}

// 纯函数写账：只改 世界.工坊.slots，保留 世界 与 世界.工坊 下全部其他字段。
export function workshopPatch(prev, slots) {
  const world = prev?.世界 || {};
  const ledger = world.工坊 || {};
  return {
    ...(prev || {}),
    世界: {
      ...world,
      工坊: { ...ledger, slots: Array.isArray(slots) ? slots : [] },
    },
  };
}

export function uniqueSlotId(slots, workshopId, craftId, day) {
  const taken = new Set((slots || []).map((s) => s?.id));
  let seq = 1;
  while (taken.has(`ws_${workshopId}_${craftId}_${day}_${seq}`)) seq += 1;
  return `ws_${workshopId}_${craftId}_${day}_${seq}`;
}

// ── 内功加速（确定性）────────────────────────────────────────────────────
export function computeNeigongSpeedup(craftOrId, neigong, { manualCut = 0, cellarBeatCut = 0 } = {}) {
  const craft = typeof craftOrId === "object" ? craftOrId : craftOf(craftOrId);
  if (!craft) return { beatCut: 0, effectiveBeats: 1, instant: false, neigongScoreBonus: 0 };
  const ng = Math.max(0, Math.min(100, Number(neigong) || 0));
  const baseBeats = Math.max(1, Number(craft.baseBeats) || 1);

  if (craft.instantNeigong && ng >= NEIGONG_INSTANT_THRESHOLD) {
    const tier = NEIGONG_SPEED_TIERS.find((t) => ng >= t.min);
    return { beatCut: baseBeats, effectiveBeats: 0, instant: true, neigongScoreBonus: tier?.scoreBonus ?? 4 };
  }

  let ngCut = 0;
  let scoreBonus = 0;
  for (const t of NEIGONG_SPEED_TIERS) {
    if (ng >= t.min && (!t.minBaseBeats || baseBeats >= t.minBaseBeats)) {
      ngCut = t.beatCut;
      scoreBonus = t.scoreBonus;
      break;
    }
  }
  const totalCut = ngCut + Math.max(0, Number(manualCut) || 0) + Math.max(0, Number(cellarBeatCut) || 0);
  const effectiveBeats = Math.max(1, baseBeats - totalCut);
  return { beatCut: totalCut, effectiveBeats, instant: false, neigongScoreBonus: scoreBonus };
}

// ── 拍子节奏（阶段、节拍窗、陈化加分）───────────────────────────────────
export function slotBeatStatus(slot) {
  const ws = workshopOf(slot?.workshopId);
  const phases = ws?.phases || ["筹备", "进行", "将成", "成熟"];
  const target = Math.max(0, Number(slot?.targetBeats) || 0);
  const done = Math.max(0, Number(slot?.beatsDone) || 0);
  const ready = target === 0 || done >= target;
  const extraBeats = ready ? Math.max(0, done - target) : 0;
  const ratio = target === 0 ? 1 : Math.min(1, done / target);
  const phaseIndex = ready ? phases.length - 1 : Math.min(phases.length - 2, Math.floor(ratio * (phases.length - 1)));
  const agingCap = ws?.agingBonusCap ?? 6;
  const agingBonus = ready ? Math.min(agingCap, extraBeats * 2) : 0;

  return {
    beatsDone: done,
    targetBeats: target,
    remainingBeats: Math.max(0, target - done),
    progressRatio: Math.round(ratio * 1000) / 1000,
    phase: phases[phaseIndex],
    phaseIndex,
    ready,
    extraBeats,
    agingBonus,
    state: ready ? (extraBeats > 0 ? "aged" : "ready") : "active",
  };
}

// 节拍窗：进行中的槽位在 1 <= beatsDone < targetBeats 且尚未在本拍照料过时，可打拍照料。
export function isOnSweetSpot(slot) {
  if (!slot) return false;
  const st = slotBeatStatus(slot);
  if (st.ready || st.targetBeats < 2) return false;
  const alreadyTendedAtBeat = Number(slot.lastTendBeat) === st.beatsDone;
  return st.beatsDone >= 1 && !alreadyTendedAtBeat;
}

export function computeBeatDelta(slot, currentDay) {
  const lastDay = Number.isFinite(slot?.lastBeatDay) ? slot.lastBeatDay : Number(slot?.startDay) || 0;
  return Math.max(0, Math.floor(Number(currentDay) || 0) - Math.floor(lastDay));
}

// ── 开槽下料（自由下料）──────────────────────────────────────────────────
function consumeInventoryMaterials(inv, requestedNames) {
  const next = [...(inv || [])];
  const consumed = [];
  for (const name of requestedNames) {
    const idx = next.findIndex((it) => itemName(it) === name);
    if (idx < 0) return null;
    consumed.push(next[idx]);
    next.splice(idx, 1);
  }
  return { nextInv: next, consumed };
}

export function probeWorkshopStart(state, { workshopId, craftId, materials } = {}) {
  const craft = craftOf(craftId);
  const ws = workshopOf(workshopId || craft?.workshopId);
  if (!ws) return REFUSE("溪边小屋没有这间工坊");
  if (!craft || craft.workshopId !== ws.id) return REFUSE("这门工艺不归这间工坊管");
  if (!atWorkshop(state, ws.id)) return REFUSE(`得站在溪边小屋的${ws.name}旁才能开槽下料`);
  const activeCount = slotsInWorkshop(state?.varTree, ws.id).length;
  if (activeCount >= ws.slotCap) return REFUSE(`${ws.name}槽位已满（${activeCount}/${ws.slotCap}），先收槽再开新活`);

  const list = Array.isArray(materials) ? materials.map(itemName).filter(Boolean) : [];
  if (list.length < craft.minMaterials) return REFUSE(`「${craft.name}」至少需要 ${craft.minMaterials} 份原料`);
  if (list.length > craft.maxMaterials) return REFUSE(`「${craft.name}」最多投入 ${craft.maxMaterials} 份原料`);
  if (craft.requiresDistiller && !hasDistiller(state)) return REFUSE(`「${craft.name}」需持有${DISTILLER_ITEM}`);

  const taken = consumeInventoryMaterials(state?.inv, list);
  if (!taken) return REFUSE("背包里的原料数量不足");
  return PASS;
}

export function settleWorkshopStart(state, { workshopId, craftId, materials } = {}) {
  const probe = probeWorkshopStart(state, { workshopId, craftId, materials });
  if (!probe.pass) return { changes: {}, logs: [{ t: "sys", text: `  ${probe.refuse}` }], slot: null };

  const craft = craftOf(craftId);
  const ws = workshopOf(craft.workshopId);
  const names = materials.map(itemName).filter(Boolean);
  const { nextInv, consumed } = consumeInventoryMaterials(state?.inv, names);
  const day = dayOfTime(state?.time);
  const neigong = neigongOf(state);
  const mods = aggregateCulinaryArtCookMods(state?.varTree);
  const cellarMatch = matchCellarRecipeBonus(craft, consumed, state);
  const manualCut = ws.id === "cellar" ? (mods.brewDaysCut || 0) : 0;
  const speedup = computeNeigongSpeedup(craft, neigong, {
    manualCut,
    cellarBeatCut: cellarMatch?.beatCut || 0,
  });
  const fit = evaluateMaterialFit(craft, consumed, { day, extraFreshDays: mods.freshDays || 0 });

  const buildSlot = (existingSlots) => {
    const base = {
      id: uniqueSlotId(existingSlots, ws.id, craft.id, day),
      workshopId: ws.id,
      craftId: craft.id,
      materials: consumed.map((it) => ({ name: itemName(it), quality: it?.quality || null })),
      startDay: day,
      lastBeatDay: day,
      beatsDone: 0,
      targetBeats: speedup.effectiveBeats,
      state: speedup.instant ? "ready" : "active",
      fitScore: fit.fitScore,
      neigong,
      neigongBoosted: speedup.beatCut > 0,
      rhythmHits: 0,
      lastTendBeat: -1,
      lastChannelDay: -1,
      cellarMatch,
      aiNaming: null,
    };
    return base;
  };
  const previewSlot = buildSlot(readWorkshop(state?.varTree).slots);

  const suffix = cellarMatch ? `（命中酒窖古方「${cellarMatch.canonicalResult}」加成）` : "";
  const timeHint = speedup.instant ? "内功催成，立等可收" : `约 ${speedup.effectiveBeats} 拍可成`;
  return {
    changes: {
      inv: nextInv,
      time: (state?.time || 0) + 1,
      varTree: (prev) => {
        const cur = readWorkshop(prev).slots;
        return workshopPatch(prev, [...cur, buildSlot(cur)]);
      },
    },
    logs: [{ t: "sys", text: `  ${ws.name}开槽：「${craft.name}」已下料（${names.join("、")}），${timeHint}${suffix}。` }],
    slot: previewSlot,
  };
}

// ── 节拍照料（拍子节奏交互）──────────────────────────────────────────────
export function probeWorkshopTend(state, { slotId } = {}) {
  const slot = readWorkshop(state?.varTree).slots.find((s) => s.id === slotId);
  if (!slot) return REFUSE("工坊里找不到这个槽位");
  if (!atWorkshop(state, slot.workshopId)) return REFUSE("得回到对应工坊旁才能照料");
  const st = slotBeatStatus(slot);
  if (st.ready) return REFUSE("这一槽已经成了，直接收货即可");
  if (Number(slot.lastTendBeat) === st.beatsDone) return REFUSE("这一拍已经照料过了，等下一拍再动");
  return PASS;
}

export function settleWorkshopTend(state, { slotId } = {}) {
  const probe = probeWorkshopTend(state, { slotId });
  if (!probe.pass) return { changes: {}, logs: [{ t: "sys", text: `  ${probe.refuse}` }], slot: null };

  const slots = readWorkshop(state?.varTree).slots;
  const target = slots.find((s) => s.id === slotId);
  const ws = workshopOf(target.workshopId);
  const sweet = isOnSweetSpot(target);
  const update = (s) => {
    const st = slotBeatStatus(s);
    const nextBeats = Math.min(st.targetBeats, st.beatsDone + (sweet ? 1 : 0));
    const nextSt = slotBeatStatus({ ...s, beatsDone: nextBeats });
    return {
      ...s,
      beatsDone: nextBeats,
      rhythmHits: (Number(s.rhythmHits) || 0) + 1,
      lastTendBeat: st.beatsDone,
      state: nextSt.state,
    };
  };
  const updatedPreview = update(target);

  return {
    changes: {
      time: (state?.time || 0) + 1,
      varTree: (prev) => {
        const cur = readWorkshop(prev).slots;
        return workshopPatch(prev, cur.map((s) => (s.id === slotId ? update(s) : s)));
      },
    },
    logs: [{ t: "sys", text: `  ${ws?.name || "工坊"}${ws?.tendVerb || "照料"}：踩中节拍${sweet ? "，进度推进 1 拍" : ""}。` }],
    slot: updatedPreview,
  };
}

// ── 主动运功催熟（内功加速，每槽每日限一次）────────────────────────────────
export function probeWorkshopChannelNeigong(state, { slotId } = {}) {
  const slot = readWorkshop(state?.varTree).slots.find((s) => s.id === slotId);
  if (!slot) return REFUSE("工坊里找不到这个槽位");
  if (!atWorkshop(state, slot.workshopId)) return REFUSE("得站在工坊旁才能运功催熟");
  if (slotBeatStatus(slot).ready) return REFUSE("这一槽已经成熟，不必再催");
  const ng = neigongOf(state);
  if (ng < 30) return REFUSE("内功火候未到（需内功 ≥ 30 方可运功催熟）");
  const day = dayOfTime(state?.time);
  if (slot.lastChannelDay === day) return REFUSE("今日已对此槽运过内功，明日再续");
  return PASS;
}

export function settleWorkshopChannelNeigong(state, { slotId } = {}) {
  const probe = probeWorkshopChannelNeigong(state, { slotId });
  if (!probe.pass) return { changes: {}, logs: [{ t: "sys", text: `  ${probe.refuse}` }], slot: null };

  const day = dayOfTime(state?.time);
  const ng = neigongOf(state);
  const boost = ng >= 80 ? 2 : 1;
  const update = (s) => {
    const nextBeats = Math.min(Math.max(1, Number(s.targetBeats) || 1), (Number(s.beatsDone) || 0) + boost);
    const nextSt = slotBeatStatus({ ...s, beatsDone: nextBeats });
    return {
      ...s,
      beatsDone: nextBeats,
      neigong: Math.max(Number(s.neigong) || 0, ng),
      neigongBoosted: true,
      lastChannelDay: day,
      state: nextSt.state,
    };
  };
  const target = readWorkshop(state?.varTree).slots.find((s) => s.id === slotId);
  const preview = update(target);

  return {
    changes: {
      time: (state?.time || 0) + 1,
      varTree: (prev) => {
        const cur = readWorkshop(prev).slots;
        return workshopPatch(prev, cur.map((s) => (s.id === slotId ? update(s) : s)));
      },
    },
    logs: [{ t: "sys", text: `  运功催熟：内息贯入槽位，推进 ${boost} 拍（${preview.beatsDone}/${preview.targetBeats}）。` }],
    slot: preview,
  };
}

// ── 跨日/跨拍推进（纯计划 + worldRules 规则壳）────────────────────────────
export function tickWorkshopSlots(state, { beatsDelta = null } = {}) {
  const slots = readWorkshop(state?.varTree).slots;
  if (!slots.length) return null;
  const day = dayOfTime(state?.time);
  let changed = false;
  const newlyReady = [];
  const nextSlots = slots.map((s) => {
    const delta = Number.isFinite(beatsDelta) ? Math.max(0, Math.floor(beatsDelta)) : computeBeatDelta(s, day);
    if (delta <= 0) return s;
    changed = true;
    const wasReady = slotBeatStatus(s).ready;
    const beatsDone = (Number(s.beatsDone) || 0) + delta;
    const next = { ...s, beatsDone, lastBeatDay: day };
    const st = slotBeatStatus(next);
    next.state = st.state;
    if (!wasReady && st.ready) newlyReady.push(next.id);
    return next;
  });
  return changed ? { slots: nextSlots, newlyReady } : null;
}

export const workshopRule = {
  id: "qizaoWorkshop",
  deps: (state) => [
    dayOfTime(state?.time),
    JSON.stringify(readWorkshop(state?.varTree).slots.map((s) => [s.id, s.beatsDone, s.targetBeats, s.lastBeatDay, s.state])),
  ],
  run: (state) => {
    const plan = tickWorkshopSlots(state);
    if (!plan) return null;
    return {
      changes: {
        varTree: (prev) => {
          const p = tickWorkshopSlots({ ...state, varTree: prev });
          return p ? workshopPatch(prev, p.slots) : prev;
        },
      },
      logs: plan.newlyReady.length
        ? [{ t: "sys", text: `  工坊报熟：${plan.newlyReady.length} 处槽位已到火候，可随时起收。` }]
        : [],
    };
  },
};

// ── AI 起名定星结果落槽（纯函数）────────────────────────────────────────
export function applyAiNamingToSlot(varTree, slotId, rawOrParsedAi, state = null) {
  const slots = readWorkshop(varTree).slots;
  const idx = slots.findIndex((s) => s.id === slotId);
  if (idx < 0) return { varTree, naming: null };
  const slot = slots[idx];
  const craft = craftOf(slot.craftId);
  const st = slotBeatStatus(slot);
  const mods = aggregateCulinaryArtCookMods(varTree);
  const scoreCard = computeWorkshopScore({
    craft,
    fitScore: slot.fitScore,
    neigong: state ? Math.max(slot.neigong || 0, neigongOf(state)) : slot.neigong,
    rhythmHits: slot.rhythmHits,
    agingBonus: st.agingBonus,
    cellarMatch: slot.cellarMatch,
    brewQualityMod: slot.workshopId === "cellar" ? (mods.brewQuality || 0) : 0,
  });
  const req = buildAiNamingProtocolRequest(slot, { scoreCard, cellarMatch: slot.cellarMatch });
  const naming = parseAiNamingProtocolResponse(rawOrParsedAi, req.deterministicAnchor);
  const nextSlots = slots.map((s, i) => (i === idx ? { ...s, aiNaming: naming } : s));
  return { varTree: workshopPatch(varTree, nextSlots), naming, request: req };
}

// ── 收获出槽（线 9 保鲜：成品不坏，写 inv 并移出 slots）──────────────────
export function probeWorkshopHarvest(state, { slotId } = {}) {
  const slot = readWorkshop(state?.varTree).slots.find((s) => s.id === slotId);
  if (!slot) return REFUSE("工坊里找不到这个槽位");
  if (!atWorkshop(state, slot.workshopId)) return REFUSE("得站在对应工坊旁才能起收");
  const st = slotBeatStatus(slot);
  if (!st.ready) return REFUSE(`火候未足——还差 ${st.remainingBeats} 拍（当前阶段：${st.phase}）`);
  return PASS;
}

export function settleWorkshopHarvest(state, { slotId, aiResponse = null } = {}) {
  const probe = probeWorkshopHarvest(state, { slotId });
  if (!probe.pass) return { changes: {}, logs: [{ t: "sys", text: `  ${probe.refuse}` }], product: null };

  const slots = readWorkshop(state?.varTree).slots;
  const slot = slots.find((s) => s.id === slotId);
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
  const naming = aiResponse != null
    ? parseAiNamingProtocolResponse(aiResponse, req.deterministicAnchor)
    : (slot.aiNaming || {
      ok: true,
      source: "fallback",
      name: fallbackProductName(slot, craft, slot.cellarMatch),
      stars: scoreCard.baseStars,
      quality: scoreCard.quality,
      tastingNote: "",
      flavorTags: [],
      errors: [],
    });

  // 若精确命中酒窖名录古方，沿用名录实物（保留全部 tag/效果），再叠加工坊星级与评语。
  const catalogBase = slot.cellarMatch?.exactClassic && slot.cellarMatch.canonicalResult
    ? makeNamedItem(slot.cellarMatch.canonicalResult)
    : null;
  const product = catalogBase
    ? {
      ...catalogBase,
      name: naming.name,
      quality: naming.quality,
      stars: naming.stars,
      workshopScore: scoreCard.score,
      workshopId: slot.workshopId,
      craftId: slot.craftId,
      tastingNote: naming.tastingNote,
      flavorTags: naming.flavorTags,
      freshnessDays: null,
      noRandomDrop: true,
    }
    : {
      id: `ws_item_${slot.id}`,
      name: naming.name,
      category: "misc",
      quality: naming.quality,
      stars: naming.stars,
      workshopScore: scoreCard.score,
      workshopId: slot.workshopId,
      craftId: slot.craftId,
      outputKind: craft?.outputKind || "food",
      tags: [...new Set([...(craft?.outputTags || ["食品"]), ...(naming.flavorTags || [])])],
      materials: (slot.materials || []).map((m) => m.name),
      tastingNote: naming.tastingNote,
      freshnessDays: craft?.shelfDays ?? null,
      noRandomDrop: true,
    };

  return {
    changes: {
      inv: (prev) => [...(prev || []), product],
      time: (state?.time || 0) + 1,
      varTree: (prev) => {
        const cur = readWorkshop(prev).slots;
        const at = cur.findIndex((s) => s.id === slotId);
        if (at < 0) return prev;
        return workshopPatch(prev, cur.filter((_, i) => i !== at));
      },
    },
    logs: [{ t: "sys", text: `  起收成货：「${product.name}」（${product.stars}星·${itemTier(product).name}，${scoreCard.score}分）已入背包。` }],
    product,
    scoreCard,
    naming,
    protocolRequest: req,
  };
}

export function settleWorkshopCancel(state, { slotId } = {}) {
  const slots = readWorkshop(state?.varTree).slots;
  const target = slots.find((s) => s.id === slotId);
  if (!target) return { changes: {}, logs: [{ t: "sys", text: "  工坊里找不到这个槽位" }] };
  return {
    changes: {
      varTree: (prev) => {
        const cur = readWorkshop(prev).slots;
        return workshopPatch(prev, cur.filter((s) => s.id !== slotId));
      },
    },
    logs: [{ t: "sys", text: `  已清空工坊槽位（${craftOf(target.craftId)?.name || target.craftId}）。` }],
  };
}
