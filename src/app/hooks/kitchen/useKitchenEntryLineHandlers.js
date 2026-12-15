import { useMemo } from "react";
import { featureCtx } from "../../runtime/gameRuntime.js";
import { gameStore, getGameEpoch, isGameEpochStale } from "../../../store/gameStore.js";
import { kitchenEnterResult } from "../../../store/kitchenView.js";
import { kitchenEntriesAt } from "../../../features/kitchen/entry.js";
import { settleBorrow } from "../../../domain/rules/kitchen/kitchenBorrow.js";
import { applyResult } from "../../../features/run.js";

export function createKitchenEntryHandlers({
  getState = () => gameStore.getState(),
  move = (...args) => featureCtx().act?.(...args),
  dispatch = (res) => applyResult(featureCtx(), res),
  getEpoch = getGameEpoch, isStale = isGameEpochStale,
} = {}) {
  let entering = false;
  return {
    handleKitchenQuickEnter: async (id) => {
      if (entering) return { ok: false, refuse: "正在往灶前走。" };
      const entry = kitchenEntriesAt(getState()).find((e) => e.building.id === id);
      if (!entry?.enabled) return { ok: false, refuse: entry?.reason || "这口灶不在眼前。" };
      entering = true;
      const epoch = getEpoch();
      try {
        if (entry.dir) {
          await move(entry.dir, [], { forceLayer: "inner" });
          if (isStale(epoch)) return { ok: false, refuse: "行程已变，请重新起灶。" };
        }
        const current = kitchenEntriesAt(getState()).find((e) => e.building.id === id);
        if (!current?.here || !current.enabled || current.cost > entry.cost) {
          return { ok: false, refuse: current?.reason || "没能走到灶前，请重新查看借灶条件。" };
        }
        const state = getState();
        const borrow = settleBorrow(state, id);
        if (!borrow.ok) return { ok: false, refuse: borrow.reason };
        const result = kitchenEnterResult({ ...state, varTree: borrow.varTree, char: borrow.char }, { venueId: id });
        if (!result) return { ok: false, refuse: "这口灶暂时起不了火。" };
        const writeStove = result.changes.varTree;
        dispatch({ ...result, changes: {
          ...result.changes,
          ...(borrow.cost ? { char: borrow.char } : {}),
          varTree: () => writeStove(borrow.varTree),
        }, logs: [
          ...(!borrow.already ? [{ t: "sys", text: borrow.cost ? `  付了 ${borrow.cost} 两炭火钱，借下${entry.building.name}。` : `  借下${entry.building.name}。` }] : []),
          ...result.logs,
        ] });
        return { ok: true };
      } finally { entering = false; }
    },
  };
}

export function useKitchenEntryLineHandlers() {
  return useMemo(() => createKitchenEntryHandlers(), []);
}
