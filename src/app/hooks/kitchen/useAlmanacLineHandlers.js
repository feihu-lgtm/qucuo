// 起灶统一 · W2-4（QZ-5.3）收功流、黄历落页与围炉点将处理器。
// 1. 监听 KITCHEN_EVENTS.SERVICE_CLOSED（打烊/收功事件），生成苏唐总评并调用 recordAlmanacPage 写入世界.黄历（同日合并、留存 40 天）；
// 2. 点将明日调用 updateSuTangDraft 写入世界.驻灶.draft（去重、至多 3 位）；
// 3. 邀请闲坐与围炉夜话复用 probeFireside / settleFireside（运行时优先走 handleFoodNetwork 叙事先行通道）。
import { useCallback, useEffect, useMemo } from "react";
import { applyResult } from "../../../features/run.js";
import { featureCtx } from "../../runtime/gameRuntime.js";
import { gameStore } from "../../../store/gameStore.js";
import { ALMANAC_DAYS, KITCHEN_EVENTS, ROUND_GUESTS, SERVICE } from "../../../domain/rules/kitchen/qizaoLedger.js";
import { almanacSummary, pruneAlmanacPages, recordAlmanacPage, updateSuTangDraft } from "../../../domain/rules/kitchen/suTangRules.js";
import { firesideLedgerOf } from "../../../domain/rules/kitchen/firesideClues.js";
import { SU_TANG_MOODS, suTangMoodOf } from "../../../domain/rules/companion/suTangKitchen.js";
import { dayOfTime } from "../../../domain/rules/economy/pouch.js";
import { cookLedgerOf } from "../../../domain/rules/economy/cookArt.js";
import { dailyShopDayKey } from "../../../domain/rules/npc/dailyShop.js";
import { isNpcKnown } from "../../../domain/rules/npc/npcAwareness.js";
import { stoveSessionView } from "../../../store/kitchen/stoveSessionView.js";
import { suTangLedgerView } from "../../../store/kitchen/suTangView.js";
import { serveLedgerView } from "../../../store/kitchen/serveView.js";
import { kitchenModeView, presentGuestsOf, probeFireside, settleFireside } from "../../../store/kitchenView.js";

const SUTANG_LOG_CHANNEL = "sutang";
const listenersByType = new Map();

/** 订阅厨房事件（KITCHEN_EVENTS），返回取消订阅函数 */
export function subscribeKitchenEvent(eventType, listener) {
  if (typeof eventType !== "string" || !eventType || typeof listener !== "function") {
    return () => {};
  }
  let set = listenersByType.get(eventType);
  if (!set) {
    set = new Set();
    listenersByType.set(eventType, set);
  }
  set.add(listener);
  return () => {
    set.delete(listener);
    if (set.size === 0) listenersByType.delete(eventType);
  };
}

/** 派发单条或多条厨房事件，返回触发的监听器数 */
export function emitKitchenEvent(eventOrList) {
  const list = Array.isArray(eventOrList) ? eventOrList : [eventOrList];
  let notified = 0;
  for (const evt of list) {
    if (!evt || typeof evt.type !== "string") continue;
    const set = listenersByType.get(evt.type);
    if (!set) continue;
    for (const fn of [...set]) {
      fn(evt);
      notified += 1;
    }
  }
  return notified;
}

const nonNegInt = (v) => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);

/** 确定性生成苏唐收功总评（无 AI 预制长正文，仅简明对账评语） */
export function buildSuTangClosingNote(page, { suTangPresent = false } = {}) {
  const dishes = Array.isArray(page?.dishes) ? page.dishes.filter(Boolean) : [];
  const dishPart = dishes.length
    ? `，出菜${dishes.slice(0, 3).join("、")}${dishes.length > 3 ? `等${dishes.length}样` : ""}`
    : "";
  const snackPart = nonNegInt(page?.snacksUsed) > 0 ? `，配小吃${nonNegInt(page.snacksUsed)}份` : "";
  const served = nonNegInt(page?.served);
  const revenue = nonNegInt(page?.revenue);
  if (suTangPresent) {
    const mood = SU_TANG_MOODS.includes(page?.mood) ? page.mood : "开心";
    return `苏唐总评（${mood}）：今日待客${served}位，进账${revenue}两${dishPart}${snackPart}。`;
  }
  return `收功记账：今日待客${served}位，进账${revenue}两${dishPart}${snackPart}。`;
}

function collectRoundStats(state, day, venueId) {
  const serve = serveLedgerView(state);
  const mode = kitchenModeView(state);
  const roundLog = Array.isArray(serve.roundLog) ? serve.roundLog : [];
  const logDishes = roundLog
    .map((entry) => (typeof entry === "string" ? entry : entry?.dish || entry?.dishName || entry?.name))
    .filter((d) => typeof d === "string" && d);
  const ledgerDishes = (cookLedgerOf(state).dishes || [])
    .filter((d) => dayOfTime(d?.time) === day && (!venueId || !d?.buildingId || d.buildingId === venueId))
    .map((d) => d?.name)
    .filter((d) => typeof d === "string" && d);
  const dishes = [...new Set([...logDishes, ...ledgerDishes])];
  const logRevenue = roundLog.reduce((sum, entry) => sum + nonNegInt(entry?.pay ?? entry?.revenue), 0);
  const logSnacks = roundLog.reduce((sum, entry) => sum + (entry?.snack ? 1 : nonNegInt(entry?.snacksUsed)), 0);
  return {
    served: roundLog.length > 0 ? roundLog.length : nonNegInt(mode.servedToday),
    revenue: roundLog.length > 0 && logRevenue > 0 ? logRevenue : nonNegInt(mode.earningsToday),
    dishes,
    snacksUsed: logSnacks,
  };
}

/**
 * 纯函数：为 AlmanacPanel 拼装一帧只读视图数据，避免 JSX 直连 domain/rules。
 */
export function almanacPanelView(state, { invitees = [], dayKey = dailyShopDayKey() } = {}) {
  const session = stoveSessionView(state);
  const su = suTangLedgerView(state);
  const pages = pruneAlmanacPages(su.almanac).slice().reverse();
  const summary = almanacSummary(su.almanac);
  const firesideLedger = firesideLedgerOf(state?.varTree);
  const rawLast = state?.varTree?.世界?.围炉夜话?.last;
  const firesideLast = Array.isArray(rawLast) ? rawLast : [];
  const present = presentGuestsOf(state).filter((n) => n?.name && n.gender !== "雄" && n.gender !== "雌");
  const presentAcquaintances = present
    .filter((n) => isNpcKnown(state?.varTree || {}, n.name))
    .map((n) => n.name);
  const draftCandidates = [...new Set([...session.queue, ...present.map((n) => n.name), ...su.draft])];
  const validInvitees = (Array.isArray(invitees) ? invitees : [])
    .filter((name) => presentAcquaintances.includes(name))
    .slice(0, ROUND_GUESTS);
  const firesideProbe = probeFireside(state, {
    guests: validInvitees.length ? validInvitees : undefined,
    dayKey,
  });
  return {
    service: session.service,
    serviceOpen: session.service === SERVICE.OPEN,
    serviceClosing: session.service === SERVICE.CLOSING,
    almanacDays: ALMANAC_DAYS,
    roundGuests: ROUND_GUESTS,
    pages,
    summary,
    draft: su.draft,
    draftCandidates,
    presentAcquaintances,
    validInvitees,
    dayKey,
    firesideProbe,
    firesideToldCount: firesideLedger.told.length,
    firesideLast,
  };
}

/**
 * 纯函数：构造收功落黄历一页的写入结果。
 * 调用 recordAlmanacPage 只写 世界.黄历（同日累加合并、留存最近 40 天）。
 */
export function closingAlmanacResult(state, payload = {}) {
  const day = Number.isFinite(payload.day) && payload.day >= 0
    ? Math.floor(payload.day)
    : dayOfTime(state?.time);
  const session = stoveSessionView(state);
  const su = suTangLedgerView(state);
  const venueId = typeof payload.venueId === "string" && payload.venueId
    ? payload.venueId
    : session.venueId;
  const stats = collectRoundStats(state, day, venueId);
  const mood = SU_TANG_MOODS.includes(payload.mood)
    ? payload.mood
    : (su.present ? suTangMoodOf(state?.companionState) : "开心");
  const basePage = {
    day,
    venueId: venueId || null,
    served: payload.served !== undefined ? nonNegInt(payload.served) : stats.served,
    revenue: payload.revenue !== undefined ? nonNegInt(payload.revenue) : stats.revenue,
    dishes: Array.isArray(payload.dishes)
      ? [...new Set(payload.dishes.filter((d) => typeof d === "string" && d))]
      : stats.dishes,
    snacksUsed: payload.snacksUsed !== undefined ? nonNegInt(payload.snacksUsed) : stats.snacksUsed,
    fullService: payload.fullService ?? null,
    mood,
  };
  const note = typeof payload.note === "string" && payload.note.trim()
    ? payload.note.trim()
    : buildSuTangClosingNote(basePage, { suTangPresent: su.present });
  const page = { ...basePage, note };
  const logEntry = su.present
    ? { t: "desc", channel: SUTANG_LOG_CHANNEL, text: note }
    : { t: "sys", text: `  ${note}` };
  return {
    page,
    changes: {
      varTree: (prev) => recordAlmanacPage(prev, page),
    },
    logs: [logEntry],
    feature: "kitchen.almanac.close",
  };
}

/**
 * 纯函数：构造点将明日写入结果（调用 updateSuTangDraft，去重并封顶 ROUND_GUESTS = 3 位）。
 */
export function almanacDraftResult(state, names = []) {
  const day = dayOfTime(state?.time);
  const unique = [...new Set((Array.isArray(names) ? names : [])
    .map((n) => (typeof n === "string" ? n.trim() : ""))
    .filter(Boolean))];
  const capped = unique.slice(0, ROUND_GUESTS);
  const dropped = unique.slice(ROUND_GUESTS);
  const logText = capped.length
    ? `  点将明日（${capped.length}/${ROUND_GUESTS}）：${capped.join("、")}。${dropped.length ? `超出上限未点：${dropped.join("、")}。` : ""}`
    : "  点将明日：已清空。";
  return {
    draft: capped,
    changes: {
      varTree: (prev) => updateSuTangDraft(prev, { names: capped, day }),
    },
    logs: [{ t: "sys", text: logText }],
    feature: "kitchen.almanac.draft",
  };
}

export function useAlmanacLineHandlers(buildingHandlers) {
  const handleFoodNetwork = buildingHandlers?.handleFoodNetwork;

  const handleAlmanacClose = useCallback((payload = {}) => {
    const result = closingAlmanacResult(gameStore.getState(), payload);
    applyResult(featureCtx(), result, { feature: result.feature });
    return result.page;
  }, []);

  const handleAlmanacKitchenEvent = useCallback((eventOrList, payload = {}) => {
    const list = Array.isArray(eventOrList) ? eventOrList : [eventOrList];
    const closingEvent = list.find((evt) => evt?.type === KITCHEN_EVENTS.SERVICE_CLOSED);
    if (!closingEvent) return false;
    handleAlmanacClose({
      ...(closingEvent.venueId ? { venueId: closingEvent.venueId } : {}),
      ...(Number.isFinite(closingEvent.day) ? { day: closingEvent.day } : {}),
      ...payload,
    });
    return true;
  }, [handleAlmanacClose]);

  useEffect(() => subscribeKitchenEvent(KITCHEN_EVENTS.SERVICE_CLOSED, (evt) => {
    handleAlmanacClose({
      ...(evt?.venueId ? { venueId: evt.venueId } : {}),
      ...(Number.isFinite(evt?.day) ? { day: evt.day } : {}),
      ...(evt?.served !== undefined ? { served: evt.served } : {}),
      ...(evt?.revenue !== undefined ? { revenue: evt.revenue } : {}),
      ...(Array.isArray(evt?.dishes) ? { dishes: evt.dishes } : {}),
      ...(evt?.snacksUsed !== undefined ? { snacksUsed: evt.snacksUsed } : {}),
      ...(evt?.fullService ? { fullService: evt.fullService } : {}),
      ...(evt?.mood ? { mood: evt.mood } : {}),
      ...(evt?.note ? { note: evt.note } : {}),
    });
  }), [handleAlmanacClose]);

  const handleAlmanacDraft = useCallback((names = []) => {
    const result = almanacDraftResult(gameStore.getState(), names);
    applyResult(featureCtx(), result, { feature: result.feature });
    return result.draft;
  }, []);

  const handleAlmanacFireside = useCallback((payload = {}) => {
    const state = gameStore.getState();
    const dayKey = payload.dayKey || dailyShopDayKey();
    const guests = Array.isArray(payload.guests) ? payload.guests.slice(0, ROUND_GUESTS) : undefined;
    const probe = probeFireside(state, { guests, dayKey });
    if (!probe.pass) {
      applyResult(featureCtx(), {
        changes: {},
        logs: [{ t: "err", text: `  ${probe.refuse}` }],
      }, { feature: "kitchen.almanac.fireside" });
      return { ok: false, refuse: probe.refuse };
    }
    if (typeof handleFoodNetwork === "function" && !payload.settleDirectly) {
      handleFoodNetwork("fireside", { guests, dayKey });
      return { ok: true, delegated: true, guests: probe.invited.map((n) => n.name) };
    }
    const settled = settleFireside(state, { guests, dayKey });
    applyResult(featureCtx(), {
      changes: settled.changes,
      logs: settled.logs,
    }, { feature: "kitchen.almanac.fireside" });
    return { ok: true, delegated: false, clues: settled.clues, guests: probe.invited.map((n) => n.name) };
  }, [handleFoodNetwork]);

  return useMemo(() => ({
    handleAlmanacClose,
    handleAlmanacDraft,
    handleAlmanacFireside,
    handleAlmanacKitchenEvent,
  }), [handleAlmanacClose, handleAlmanacDraft, handleAlmanacFireside, handleAlmanacKitchenEvent]);
}
