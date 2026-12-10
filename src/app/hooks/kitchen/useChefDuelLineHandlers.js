// 斗厨与三城大赛独立处理器（起灶统一 W3-2 · QZ-7.2）：
//   handleChefDuelServe           走统一上菜去处（makeChefDuelDestination）校验并从 dishStore 呈菜斗厨结算
//   handleCookoffDishServe        走统一上菜去处（makeCookoffServeDestination）校验并从 dishStore 呈菜参三城大赛
//   handleChefDuelChallengePrompt 生成斗厨叫阵武侠叙事提示词（只读，零状态写入）
// 纯结果构造器同步导出供单测直接验证；hook 内所有状态写入均经 applyResult(featureCtx(), ...) 派发。

import { useCallback, useMemo } from "react";
import { featureCtx } from "../../runtime/gameRuntime.js";
import { gameStore } from "../../../store/gameStore.js";
import { applyResult } from "../../../features/run.js";
import { validateServeSelection } from "../../../store/kitchen/serveView.js";
import { isServeDestination } from "../../../domain/rules/kitchen/qizaoLedger.js";
import {
  CHEF_DUEL_SERVE_DESTINATION,
  COOKOFF_SERVE_DESTINATION,
  duelMinScoreOf,
  makeChefDuelDestination,
  makeCookoffServeDestination,
  resolveDuelChef,
} from "../../../domain/rules/kitchen/chefDuelServe.js";
import { buildChefDuelChallengePrompt } from "../../../domain/rules/kitchen/chefDuelCopy.js";

/** 斗厨亮灶纯结果构造：经 isServeDestination + validateServeSelection 双校验后结算 */
export function chefDuelServeResult(state, { seq, chefKey = null, chef = null, wine = null } = {}) {
  const target = chef || chefKey || null;
  const destination = target ? makeChefDuelDestination(target) : CHEF_DUEL_SERVE_DESTINATION;
  if (!isServeDestination(destination)) {
    return { changes: {}, logs: [{ t: "err", text: "  斗厨上菜去处无效。" }], duel: null };
  }
  const picks = [{ seq, chefKey, chef, ...(wine ? { wine } : {}) }];
  const check = validateServeSelection(destination, picks, state);
  if (!check.ok) {
    return { changes: {}, logs: [{ t: "err", text: `  ${check.reason}。` }], duel: null };
  }
  return destination.settle(state, picks);
}

/** 三城大赛呈菜纯结果构造：经 isServeDestination + validateServeSelection 双校验后结算 */
export function cookoffDishServeResult(state, { seq, contestId = null, wine = null, requireAtDistrict = true } = {}) {
  const destination = contestId || !requireAtDistrict
    ? makeCookoffServeDestination(contestId, { requireAtDistrict })
    : COOKOFF_SERVE_DESTINATION;
  if (!isServeDestination(destination)) {
    return { changes: {}, logs: [{ t: "err", text: "  三城大赛上菜去处无效。" }], cookoff: null };
  }
  const picks = [{ seq, contestId, ...(wine ? { wine } : {}) }];
  const check = validateServeSelection(destination, picks, state);
  if (!check.ok) {
    return { changes: {}, logs: [{ t: "err", text: `  ${check.reason}。` }], cookoff: null };
  }
  return destination.settle(state, picks);
}

/** 斗厨叫阵提示词纯构造（零状态写入） */
export function chefDuelChallengePromptResult(state, chefOrKey) {
  const chef = resolveDuelChef(chefOrKey);
  if (!chef) return { ok: false, reason: "未找到该斗厨对手", promptBundle: null };
  const promptBundle = buildChefDuelChallengePrompt({
    chef,
    district: state?.room?.name || chef.district,
    room: state?.innerRoom || chef.room,
    minScore: duelMinScoreOf(chef.cap),
    playerName: state?.char?.name || "你",
  });
  return { ok: true, reason: null, promptBundle };
}

export function createChefDuelLineHandlers({
  getState = () => gameStore.getState(),
  dispatch = (result, meta) => applyResult(featureCtx(), result, meta),
} = {}) {
  const handleChefDuelServe = (payload = {}) => {
    const settled = chefDuelServeResult(getState(), payload);
    dispatch(settled, { feature: "kitchen.chefDuelServe" });
    return settled;
  };

  const handleCookoffDishServe = (payload = {}) => {
    const settled = cookoffDishServeResult(getState(), payload);
    dispatch(settled, { feature: "kitchen.cookoffDishServe" });
    return settled;
  };

  const handleChefDuelChallengePrompt = (chefOrKey) => chefDuelChallengePromptResult(getState(), chefOrKey);

  return {
    handleChefDuelServe,
    handleCookoffDishServe,
    handleChefDuelChallengePrompt,
  };
}

export function useChefDuelLineHandlers() {
  const api = useMemo(() => createChefDuelLineHandlers(), []);
  const handleChefDuelServe = useCallback((payload) => api.handleChefDuelServe(payload), [api]);
  const handleCookoffDishServe = useCallback((payload) => api.handleCookoffDishServe(payload), [api]);
  const handleChefDuelChallengePrompt = useCallback((chefOrKey) => api.handleChefDuelChallengePrompt(chefOrKey), [api]);

  return useMemo(() => ({
    handleChefDuelServe,
    handleCookoffDishServe,
    handleChefDuelChallengePrompt,
  }), [handleChefDuelServe, handleCookoffDishServe, handleChefDuelChallengePrompt]);
}
