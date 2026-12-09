import { useEffect, useMemo, useState } from "react";
import { QuestList } from "../../screens/QuestLogScreen.jsx";
import { questSignatures } from "../../../store/questFreshView.js";
import { markActivitySeen, unseenKeys, useSeenKeys } from "../../../store/activitySeenStore.js";

// 任务面一打开（且真在眼前：手机上右栏没切到时不算），把还没看过的新段记成已看，面标签的红点随之消；
// 这一眼里新出现的卡片留一粒点，直到切走这一面——像来信未读，点开即读，但读的那一刻看得见是哪封。
export default function QuestModule({ questProgress = {}, flags = [], scene, isMobile = false, mobileColumn = "right" }) {
  const visible = !isMobile || mobileColumn === "right";
  const sigs = useMemo(() => questSignatures(questProgress), [questProgress]);
  const seen = useSeenKeys();
  const [freshIds, setFreshIds] = useState(() => new Set());
  useEffect(() => {
    if (!visible) return;
    const newKeys = new Set(unseenKeys(sigs.map((s) => s.key), seen));
    if (!newKeys.size) return;
    const ids = sigs.filter((s) => newKeys.has(s.key)).map((s) => s.id);
    setFreshIds((prev) => new Set([...prev, ...ids]));
    markActivitySeen([...newKeys]);
  }, [visible, sigs, seen]);
  return (
    <section aria-label="任务">
      <QuestList questProgress={questProgress} flags={flags} scene={scene} freshIds={freshIds} />
    </section>
  );
}
