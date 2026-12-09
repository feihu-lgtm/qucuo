// 右栏任务面顶上的「手头委托」：接下的民间委托不必回告示栏也看得见进度。
// 只显示快照里的事实与接单时锁进的现写文字；交差仍回告示栏办。
import { useMemo } from "react";
import { useGameStore } from "../../../store/gameStore.js";
import { activeCommissionsView } from "../../../store/commissionBoardView.js";
import { factLine, waitLine } from "../../screens/buildings/commissionLines.js";

export default function CommissionTracker({ freshIds = new Set() }) {
  const questProgress = useGameStore((s) => s.questProgress);
  const inv = useGameStore((s) => s.inv);
  const list = useMemo(() => activeCommissionsView({ questProgress, inv }), [questProgress, inv]);
  if (!list.length) return null;
  return (
    <section className="commission-tracker" aria-label="手头委托">
      <div className="commission-head">手头委托<span className="commission-sub">{list.length} / 5 件</span></div>
      {list.map((c) => (
        <div key={c.id} className="commission-card" data-state={c.ready ? "ready" : "active"} data-quirk={c.quirk ? "" : undefined}>
          <div className="commission-title">
            {freshIds.has(c.id) && <span className="commission-fresh" aria-label="有新动静" />}
            <span className="commission-giver">{c.giver}</span>
            <span>{c.title}</span>
          </div>
          <div className="commission-fact">{factLine(c)}</div>
          <div className="commission-wait">{c.ready ? `办妥了，回${c.boardDistrict || ""}告示栏交差` : waitLine(c)}</div>
        </div>
      ))}
    </section>
  );
}
