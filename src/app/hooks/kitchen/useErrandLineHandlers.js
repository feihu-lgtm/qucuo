// 请厨差事线处理器（起灶统一 W3-3 · QZ-7.3）：
//   handleErrandServe           按请厨上菜去处校验 maxFood/wineRule，调用 errandServeDestinationOf(state).settle 结算菜库交菜
//   handleErrandTake            接下请厨差事（确定性落账）
//   handleErrandReport          回东家跟前复命结算酬银与势力声誉
//   handleErrandDelegateDeliver 苏唐全包代做交菜
// 纯结果构造器同步导出供单测直接验证；hook 内所有状态写入均经 applyResult(featureCtx(), ...) 派发。
import { useCallback, useMemo } from "react";
import { featureCtx } from "../../runtime/gameRuntime.js";
import { gameStore } from "../../../store/gameStore.js";
import { applyResult } from "../../../features/run.js";
import { validateServeSelection } from "../../../store/kitchen/serveView.js";
import { errandServeDestinationOf } from "../../../domain/rules/kitchen/chefErrand.js";
import {
  settleErrandDeliver, settleErrandReport, settleErrandTake,
} from "../../../features/buildings/chefErrand.js";

/** 按请厨上菜去处校验并结算从统一菜库拣菜交付 */
export function errandServeResult(state, picks) {
  const dest = errandServeDestinationOf(state);
  const check = validateServeSelection(dest, picks, state);
  if (!check.ok) {
    return { changes: {}, logs: [{ t: "err", text: `  ${check.reason}。` }] };
  }
  return dest.settle(state, picks);
}

/** 请厨接单纯结果包装 */
export function errandTakeResult(state, errandId) {
  return settleErrandTake(state, errandId);
}

/** 请厨复命纯结果包装 */
export function errandReportResult(state) {
  return settleErrandReport(state);
}

/** 请厨苏唐全包代劳纯结果包装 */
export function errandDelegateDeliverResult(state) {
  return settleErrandDeliver(state, { delegate: true });
}

export function useErrandLineHandlers() {
  const handleErrandServe = useCallback((picks) => {
    let settled = null;
    applyResult(featureCtx(), () => {
      settled = errandServeResult(gameStore.getState(), picks);
      applyResult(featureCtx(), settled, { feature: "kitchen.errandServe" });
    }, { feature: "kitchen.errandServeClick" });
    return settled;
  }, []);

  const handleErrandTake = useCallback((errandId) => {
    let settled = null;
    applyResult(featureCtx(), () => {
      settled = errandTakeResult(gameStore.getState(), errandId);
      applyResult(featureCtx(), settled, { feature: "kitchen.errandTake" });
    }, { feature: "kitchen.errandTakeClick" });
    return settled;
  }, []);

  const handleErrandReport = useCallback(() => {
    let settled = null;
    applyResult(featureCtx(), () => {
      settled = errandReportResult(gameStore.getState());
      applyResult(featureCtx(), settled, { feature: "kitchen.errandReport" });
    }, { feature: "kitchen.errandReportClick" });
    return settled;
  }, []);

  const handleErrandDelegateDeliver = useCallback(() => {
    let settled = null;
    applyResult(featureCtx(), () => {
      settled = errandDelegateDeliverResult(gameStore.getState());
      applyResult(featureCtx(), settled, { feature: "kitchen.errandDelegateDeliver" });
    }, { feature: "kitchen.errandDelegateDeliverClick" });
    return settled;
  }, []);

  return useMemo(() => ({
    handleErrandServe,
    handleErrandTake,
    handleErrandReport,
    handleErrandDelegateDeliver,
  }), [handleErrandServe, handleErrandTake, handleErrandReport, handleErrandDelegateDeliver]);
}
