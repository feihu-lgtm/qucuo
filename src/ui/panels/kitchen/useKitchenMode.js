// 起灶各面板共用的读数切片：订阅 gameStore 里灶上会用到的几块，拼成一份给各门面视图算一帧。
import { useMemo } from "react";
import { useGameStore } from "../../../store/gameStore.js";

export function useKitchenState() {
  const varTree = useGameStore((s) => s.varTree);
  const time = useGameStore((s) => s.time);
  const inv = useGameStore((s) => s.inv);
  const char = useGameStore((s) => s.char);
  const flags = useGameStore((s) => s.flags);
  const companionState = useGameStore((s) => s.companionState);
  const room = useGameStore((s) => s.room);
  const innerRoomName = useGameStore((s) => s.innerRoomName);
  const questProgress = useGameStore((s) => s.questProgress);
  return useMemo(() => ({ varTree, time, inv, char, flags, companionState, room, innerRoomName, questProgress }), [varTree, time, inv, char, flags, companionState, room, innerRoomName, questProgress]);
}
