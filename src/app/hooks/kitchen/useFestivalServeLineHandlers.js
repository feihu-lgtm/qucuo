// 盛事掌勺上席处理器（起灶统一 W3-1 · QZ-7.1）：
//   handleFestivalServe 按盛事上菜去处校验菜库与酒水，经 festivalServe 确定性结算并落账。
// 独立 hook，登记在 useKitchenLineHandlers.js，不碰 GameLayout.jsx 与其他并行包领域。
import { useCallback, useMemo } from "react";
import { featureCtx } from "../../runtime/gameRuntime.js";
import { gameStore } from "../../../store/gameStore.js";
import { applyResult } from "../../../features/run.js";
import { validateServeSelection } from "../../../store/kitchen/serveView.js";
import {
  FESTIVAL_SERVE_DESTINATION,
  makeFestivalServeDestination,
} from "../../../domain/rules/kitchen/festivalServe.js";

/** 盛事掌勺上席纯结果构造：先走统一上菜去处选菜校验，再交由去处 settle 结算 */
export function festivalServeResult(state, picks, { ceremonyId = null } = {}) {
  const dest = ceremonyId ? makeFestivalServeDestination({ ceremonyId }) : FESTIVAL_SERVE_DESTINATION;
  const check = validateServeSelection(dest, picks, state);
  if (!check.ok) {
    return {
      changes: {},
      logs: [{ t: "err", text: `  ${check.reason}。` }],
      served: [],
      critiques: [],
      facts: "",
    };
  }
  return dest.settle(state, picks);
}

export function useFestivalServeLineHandlers() {
  const handleFestivalServe = useCallback((picks, options = {}) => {
    let settled = null;
    applyResult(featureCtx(), () => {
      settled = festivalServeResult(gameStore.getState(), picks, options);
      applyResult(featureCtx(), settled, { feature: "kitchen.festivalServe" });
    }, { feature: "kitchen.festivalServeClick" });
    return settled;
  }, []);

  return useMemo(() => ({
    handleFestivalServe,
  }), [handleFestivalServe]);
}
