import { useMemo } from "react";
import { featureCtx } from "../../runtime/gameRuntime.js";
import { gameStore, getGameEpoch, isGameEpochStale } from "../../../store/gameStore.js";
import { sessionUiStore } from "../../../store/sessionUiStore.js";
import { kitchenEnterResult } from "../../../store/kitchenView.js";
import { kitchenEntriesAt } from "../../../features/kitchen/entry.js";
import { settleBorrow } from "../../../domain/rules/kitchen/kitchenBorrow.js";
import { applyResult } from "../../../features/run.js";

export function createKitchenEntryHandlers({
  getState = () => gameStore.getState(),
  move = (...args) => featureCtx().act?.(...args),
  dispatch = (res) => applyResult(featureCtx(), res),
  getEpoch = getGameEpoch, isStale = isGameEpochStale,
  getDungeonShell = () => sessionUiStore.getState().dungeonShell,
  captureUndo = () => featureCtx().captureUndo?.(),
} = {}) {
  let entering = false;
  // 地宫外壳的接管态只在会话 UI store，不在存档：取状态时合入，地宫共屏期间入口一律不显示、不落账
  const view = () => ({ ...getState(), dungeonShell: getDungeonShell() });
  return {
    handleKitchenQuickEnter: async (id) => {
      if (entering) return { ok: false, refuse: "正在往灶前走。" };
      const entry = kitchenEntriesAt(view()).find((e) => e.building.id === id);
      if (!entry?.enabled) return { ok: false, refuse: entry?.reason || "这口灶不在眼前。" };
      entering = true;
      const epoch = getEpoch();
      try {
        if (entry.dir) {
          await move(entry.dir, [], { forceLayer: "inner" });
          if (isStale(epoch)) return { ok: false, refuse: "行程已变，请重新起灶。" };
        }
        const current = kitchenEntriesAt(view()).find((e) => e.building.id === id);
        if (!current?.here || !current.enabled || current.cost > entry.cost) {
          return { ok: false, refuse: current?.reason || "没能走到灶前，请重新查看借灶条件。" };
        }
        const state = view();
        const borrow = settleBorrow(state, id);
        if (!borrow.ok) return { ok: false, refuse: borrow.reason };
        const result = kitchenEnterResult({ ...state, varTree: borrow.varTree, char: borrow.char }, { venueId: id });
        if (!result) return { ok: false, refuse: "这口灶暂时起不了火。" };
        // 人已在灶前时没有移动回合代为装回滚点：写账前自己捕一格，回滚只撤这次起灶；前屋直达沿用移动前的快照
        if (!entry.dir) captureUndo();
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
