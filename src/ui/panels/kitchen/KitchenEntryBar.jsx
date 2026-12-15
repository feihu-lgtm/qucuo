import React, { useState } from "react";
import { kitchenEntriesAt } from "../../../store/kitchen/entryView.js";
import { useKitchenEntryLineHandlers } from "../../../app/hooks/kitchen/useKitchenEntryLineHandlers.js";
import { useSessionUi } from "../../../store/sessionUiStore.js";
import { useKitchenState } from "./useKitchenMode.js";
import { openStovePanel } from "./stove/stoveUi.js";

export default function KitchenEntryBar() {
  const state = useKitchenState();
  const { handleKitchenQuickEnter } = useKitchenEntryLineHandlers();
  const loading = useSessionUi((s) => s.loading);
  const [pending, setPending] = useState(false);
  const [warn, setWarn] = useState("");
  const entries = kitchenEntriesAt(state);
  if (!entries.length) return null;
  const enter = async (id) => {
    setPending(true); setWarn("");
    try {
      const res = await handleKitchenQuickEnter(id);
      if (res.ok) openStovePanel("cook");
      else setWarn(res.refuse);
    } catch { setWarn("没能起灶，请稍后再试。"); }
    finally { setPending(false); }
  };
  return (
    <section className="km-strip" aria-label="此地厨房">
      {entries.map((entry) => (
        <div className="km-strip-row" key={entry.building.id}>
          <span className="km-strip-label">厨房</span>
          <span className="km-strip-venue">{entry.building.name}</span>
          <button type="button" className="km-btn" disabled={!entry.enabled || pending || loading} onClick={() => enter(entry.building.id)}>
            {pending ? "正在起灶…" : entry.label}
          </button>
          <p className="km-entry-hint">{entry.reason || (entry.here ? "就在此处，起灶后直接选料做菜。" : `后厨就在旁边 · ${entry.hint}`)}</p>
        </div>
      ))}
      {warn && <p className="km-note" role="alert">{warn}</p>}
    </section>
  );
}
