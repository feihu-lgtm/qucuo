// 驻灶营业界面读数：订阅 gameStore 的相关切片，交给 store/kitchenView.js 的纯函数视图算一帧。
import { useMemo } from "react";
import { useGameStore } from "../../../store/gameStore.js";
import { kitchenModeView, previewServeScore } from "../../../store/kitchenView.js";

export function useKitchenState() {
  const varTree = useGameStore((s) => s.varTree);
  const time = useGameStore((s) => s.time);
  const inv = useGameStore((s) => s.inv);
  const char = useGameStore((s) => s.char);
  const companionState = useGameStore((s) => s.companionState);
  const room = useGameStore((s) => s.room);
  const innerRoomName = useGameStore((s) => s.innerRoomName);
  return useMemo(() => ({ varTree, time, inv, char, companionState, room, innerRoomName }), [varTree, time, inv, char, companionState, room, innerRoomName]);
}

export function useKitchenMode() {
  const state = useKitchenState();
  // 在场客人按当前内室可见过滤（kitchenModeView 默认口径，与开灶落座同一函数）
  return useMemo(() => kitchenModeView(state), [state]);
}

export { previewServeScore };
