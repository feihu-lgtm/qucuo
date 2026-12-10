// 灶上分赠处理器（起灶统一 W4-1，旧烹饪台撤除后接手丐帮破庙大灶的分赠），经 useKitchenLineHandlers 并进 kitchenHandlers：
//   handleShareDish(seq)  把菜库里一道菜整锅分给流民（features/buildings/shareKitchen.js 结算），返回 { ok, refuse? }
// 写入一律经 applyResult(featureCtx(), …)；拒绝时只出一句 err 行、零状态。
import { useCallback, useMemo } from "react";
import { featureCtx } from "../../runtime/gameRuntime.js";
import { gameStore } from "../../../store/gameStore.js";
import { applyResult } from "../../../features/run.js";
import { shareStoredDish } from "../../../features/buildings/shareKitchen.js";

export function shareDishResult(state, seq) {
  const res = shareStoredDish(state, seq);
  if (res.refuse) return { ok: false, refuse: res.refuse, result: { changes: {}, logs: [{ t: "err", text: `  ${res.refuse}。` }] } };
  return { ok: true, result: { changes: res.changes, logs: res.logs } };
}

export function createShareKitchenHandlers({
  getState = () => gameStore.getState(),
  dispatch = (result, meta) => applyResult(featureCtx(), result, meta),
} = {}) {
  return {
    handleShareDish: (seq) => {
      const out = shareDishResult(getState(), seq);
      dispatch(out.result, { feature: "kitchen.shareDish" });
      return out.ok ? { ok: true } : { ok: false, refuse: out.refuse };
    },
  };
}

export function useShareKitchenLineHandlers() {
  const api = useMemo(() => createShareKitchenHandlers(), []);
  const handleShareDish = useCallback((seq) => api.handleShareDish(seq), [api]);
  return useMemo(() => ({ handleShareDish }), [handleShareDish]);
}
