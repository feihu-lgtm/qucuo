// 野炊起灶条（起灶统一 W4-1 接线）：人在野外、背着能野炊的锅、还没起灶时，中栏正文上方出一条起灶条。
// 只经 store/kitchen/campView 门面读；点「起灶」调 handleCampLight（门槛不过由处理器出 err 行）。
// 灶前已有一摊火或铺子还挂着牌时按钮灰着并写明原因；背着几口锅时可先挑一口架上。零内联样式。
import React, { useMemo, useState } from "react";
import { campStoveEntryView } from "../../../store/kitchen/campView.js";
import { useKitchenState } from "./useKitchenMode.js";
import KitchenEntryBar from "./KitchenEntryBar.jsx";
import { openStovePanel } from "./stove/stoveUi.js";
import "./kitchenMode.css";

/** 起灶条本体（纯展示）：entry 来自 campStoveEntryView，null 时不出条 */
export function CampStoveBarView({ entry, onLight }) {
  const [potId, setPotId] = useState(null);
  if (!entry) return null;
  const pick = entry.cookware.find((c) => c.id === potId) || entry.cookware[0];
  return (
    <div className="km-strip" role="region" aria-label="野炊起灶">
      <div className="km-strip-row">
        <span className="km-strip-label">野炊</span>
        <span className="km-strip-venue">{entry.place}</span>
        {entry.cookware.length > 1
          ? (
            <select className="km-chip" aria-label="架哪口锅" value={pick?.id || ""} onChange={(e) => setPotId(e.target.value)}>
              {entry.cookware.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          )
          : <span className="km-chip">{pick?.name}</span>}
        {entry.reason && <span className="km-chip" data-tone="dim">{entry.reason}</span>}
        <button type="button" className="km-btn" disabled={!entry.enabled || typeof onLight !== "function"}
          onClick={() => onLight?.({ cookwareId: pick?.id })}>{entry.label}</button>
      </div>
    </div>
  );
}

export function CampStoveBar({ onLight }) {
  const state = useKitchenState();
  const entry = useMemo(() => campStoveEntryView(state), [state]);
  const light = (payload) => {
    const result = onLight?.(payload);
    if (result && !result.refused && !result.refuse) openStovePanel("cook");
  };
  return <><KitchenEntryBar /><CampStoveBarView entry={entry} onLight={typeof onLight === "function" ? light : undefined} /></>;
}
