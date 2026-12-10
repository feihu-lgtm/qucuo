// 右栏「新活动」红点的一处算账：入口条（此地可入的副本与盛事）与任务面（进行中任务的当前段）
// 各有哪些键还没看过。RightPanel 给任务面打点，GameLayout 给手机底栏「右」打点，ActivityEntryBar 列入口——
// 三处读同一份结果，不各算各的。
import { useMemo } from "react";
import { useGameStore } from "../../store/gameStore.js";
import { activityEntriesAt } from "../../store/activityEntryView.js";
import { questSignatures } from "../../store/questFreshView.js";
import { useSeenKeys } from "../../store/activitySeenStore.js";
import { dungeonPlugin } from "../plugins/dungeonPlugin.js";

export function useActivityFresh() {
  const room = useGameStore((s) => s.room);
  const innerRoomName = useGameStore((s) => s.innerRoomName);
  const varTree = useGameStore((s) => s.varTree);
  const paomaFestival = useGameStore((s) => s.paomaFestival);
  const questProgress = useGameStore((s) => s.questProgress);
  const seen = useSeenKeys();
  const entries = useMemo(
    () => activityEntriesAt({ room, innerRoomName, varTree, paomaFestival, dungeonEnabled: dungeonPlugin.enabled }),
    [room, innerRoomName, varTree, paomaFestival],
  );
  const inv = useGameStore((s) => s.inv);
  const quests = useMemo(() => questSignatures(questProgress, inv), [questProgress, inv]);
  return useMemo(() => {
    const known = new Set(seen);
    const freshEntryKeys = entries.filter((e) => !known.has(e.key)).map((e) => e.key);
    const freshQuests = quests.filter((q) => !known.has(q.key));
    return {
      district: room?.name || "",
      entries, quests, freshEntryKeys, freshQuests,
      entryFresh: freshEntryKeys.length > 0,
      questFresh: freshQuests.length > 0,
    };
  }, [entries, quests, seen, room?.name]);
}
