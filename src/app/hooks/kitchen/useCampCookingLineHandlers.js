// 野炊独立处理器（起灶统一 W3-4 · QZ-7.4），经 useKitchenLineHandlers 并进 kitchenHandlers：
//   handleCampLight            野外背便携锅起灶（门槛不过只出一句 err 行，零状态）
//   handleCampCook             篝火上做一道，进统一菜库 dishStore，野炊加分落在底分上
//   handleCampSeatGuest        闻香引客引来的过路人入座（篝火边至多一位）
//   handleCampServe            篝火分食：走 CAMP_SERVE_DESTINATION，结算同营业上菜
//   handleCampExtinguish       收灶：人离灶、剩菜按份打包入囊、来客离席、清场合位
//   handleCampSiteCheck        换房扫账：人离了篝火就替他收灶
//   handleCampNarrationPrompt  野炊四时刻的说书人提示词（只读，零写入）
// 纯结果构造器同步导出供单测直接验证；写入一律经 applyResult(featureCtx(), …)，厨房事件经 emitKitchenEvent 广播。
// 起灶外壳的接线（收尾包 W4-1 · QZ-Z.1 接实）：中栏野炊起灶条调 handleCampLight；中栏顶条「收灶」与右栏「熄火出灶」
// 在野炊时调 handleCampExtinguish；主厨开火、备餐上菜按野炊场合走 campCookDish 与篝火分食去处；
// 换房扫账由本 hook 订阅 gameStore，人一离开篝火就替他收灶（幂等，CenterPanel 与 GameLayout 各调一次也只收一次）。
import { useCallback, useEffect, useMemo } from "react";
import { featureCtx } from "../../runtime/gameRuntime.js";
import { gameStore } from "../../../store/gameStore.js";
import { applyResult } from "../../../features/run.js";
import { validateServeSelection } from "../../../store/kitchen/serveView.js";
import { campSessionView } from "../../../store/kitchen/campView.js";
import {
  CAMP_SERVE_DESTINATION, campCookDish, extinguishCampStove, lightCampStove, seatCampGuest, tickCampSite,
} from "../../../domain/rules/kitchen/campCooking.js";
import { buildCampNarrationPrompt } from "../../../domain/rules/kitchen/campCookingCopy.js";
import { emitKitchenEvent } from "./useAlmanacLineHandlers.js";

const refused = (refuse, feature) => ({ changes: {}, logs: [{ t: "err", text: `  ${refuse}。` }], events: [], feature, refused: refuse });

export function campLightResult(state, payload = {}) {
  const res = lightCampStove(state, payload);
  return res.refuse ? refused(res.refuse, "kitchen.campLight") : { ...res, feature: "kitchen.campLight" };
}

export function campCookResult(state, payload = {}) {
  const res = campCookDish(state, payload);
  return res.refuse ? refused(res.refuse, "kitchen.campCook") : { ...res, feature: "kitchen.campCook" };
}

export function campSeatGuestResult(state, name) {
  const res = seatCampGuest(state, name);
  return res.refuse ? refused(res.refuse, "kitchen.campGuest") : { ...res, feature: "kitchen.campGuest" };
}

/** 篝火分食：picks = [{ seq, guest, wine? }]，先按去处校验份数与在座，再交结算器 */
export function campServeResult(state, picks = []) {
  const check = validateServeSelection(CAMP_SERVE_DESTINATION, picks, state);
  if (!check.ok) return refused(check.reason, "kitchen.campServe");
  return { events: [], ...CAMP_SERVE_DESTINATION.settle(state, picks), feature: "kitchen.campServe" };
}

export function campExtinguishResult(state) {
  const res = extinguishCampStove(state);
  return res.refuse ? refused(res.refuse, "kitchen.campExtinguish") : { ...res, feature: "kitchen.campExtinguish" };
}

/** 人离了篝火才有结果，否则返回 null（不出任何行） */
export function campSiteCheckResult(state) {
  const res = tickCampSite(state);
  return res ? { ...res, feature: "kitchen.campAway" } : null;
}

/** 野炊说书人提示词：经野炊门面取地点、锅、来客，调用方可补 dish / packed */
export function campNarrationPromptResult(state, phase = "light", extra = {}) {
  const camp = campSessionView(state);
  if (!camp.camping) return { ok: false, reason: "眼下没在野炊", promptBundle: null };
  const promptBundle = buildCampNarrationPrompt({
    phase,
    time: state?.time,
    district: camp.district,
    innerRoom: camp.innerRoom,
    potName: camp.potName,
    guests: camp.guests,
    playerName: state?.char?.name || "你",
    ...extra,
  });
  return { ok: true, reason: null, promptBundle };
}

export function createCampCookingHandlers({
  getState = () => gameStore.getState(),
  dispatch = (result, meta) => applyResult(featureCtx(), result, meta),
  emit = emitKitchenEvent,
} = {}) {
  const run = (result) => {
    if (!result) return null;
    const { events = [], feature, ...rest } = result;
    dispatch(rest, { feature });
    if (events.length) emit(events);
    return result;
  };
  return {
    handleCampLight: (payload) => run(campLightResult(getState(), payload)),
    handleCampCook: (payload) => run(campCookResult(getState(), payload)),
    handleCampSeatGuest: (name) => run(campSeatGuestResult(getState(), name)),
    handleCampServe: (picks) => run(campServeResult(getState(), picks)),
    handleCampExtinguish: () => run(campExtinguishResult(getState())),
    handleCampSiteCheck: () => run(campSiteCheckResult(getState())),
    handleCampNarrationPrompt: (phase, extra) => campNarrationPromptResult(getState(), phase, extra),
  };
}

// 换房扫账：store 一变就排一个微任务看人是否离了篝火；同一轮变更只排一次，结果为 null（没在野炊或人还在火边）就什么都不写
let siteCheckScheduled = false;
export function scheduleCampSiteCheck(run = () => createCampCookingHandlers().handleCampSiteCheck()) {
  if (siteCheckScheduled) return false;
  siteCheckScheduled = true;
  queueMicrotask(() => {
    siteCheckScheduled = false;
    try { run(); } catch { /* 扫账出错不拖垮别的订阅者，下次变更再试 */ }
  });
  return true;
}

export function useCampCookingLineHandlers() {
  useEffect(() => gameStore.subscribe(() => { scheduleCampSiteCheck(); }), []);
  const api = useMemo(() => createCampCookingHandlers(), []);
  const handleCampLight = useCallback((payload) => api.handleCampLight(payload), [api]);
  const handleCampCook = useCallback((payload) => api.handleCampCook(payload), [api]);
  const handleCampSeatGuest = useCallback((name) => api.handleCampSeatGuest(name), [api]);
  const handleCampServe = useCallback((picks) => api.handleCampServe(picks), [api]);
  const handleCampExtinguish = useCallback(() => api.handleCampExtinguish(), [api]);
  const handleCampSiteCheck = useCallback(() => api.handleCampSiteCheck(), [api]);
  const handleCampNarrationPrompt = useCallback((phase, extra) => api.handleCampNarrationPrompt(phase, extra), [api]);
  return useMemo(() => ({
    handleCampLight,
    handleCampCook,
    handleCampSeatGuest,
    handleCampServe,
    handleCampExtinguish,
    handleCampSiteCheck,
    handleCampNarrationPrompt,
  }), [handleCampLight, handleCampCook, handleCampSeatGuest, handleCampServe, handleCampExtinguish, handleCampSiteCheck, handleCampNarrationPrompt]);
}
