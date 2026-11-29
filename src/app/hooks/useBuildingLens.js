// 界面取建筑透镜的钩子：只读，随据点、时辰、活世界账本、当前房间人物变化重算。
import { useMemo } from "react";
import { useGameStore, gameStore } from "../../store/gameStore.js";
import { selectEffectiveStats } from "../../features/stats/logic.js";
import { lensFor } from "../buildingWorld.js";

export function useBuildingLens(building) {
  const room = useGameStore((s) => s.room);
  const innerRoomName = useGameStore((s) => s.innerRoomName);
  const varTree = useGameStore((s) => s.varTree);
  const time = useGameStore((s) => s.time);
  const char = useGameStore((s) => s.char);
  return useMemo(() => {
    if (!building) return null;
    const stats = selectEffectiveStats(gameStore.getState()).effectiveSpecialNow || char?.special || {};
    return lensFor({ room, innerRoomName, varTree, time }, building, stats);
  }, [building, room, innerRoomName, varTree, time, char]);
}
