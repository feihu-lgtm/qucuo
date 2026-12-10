// 出招按钮（TeamDuelScreen.jsx 经 DuelScreen 转发复用）。

import React from "react";
import { TYPE_ICON } from "./duelShared.js";
import { QUALITY_COLOR } from "../../../domain/data/items/qualityColor.js";
import { tierNameOf, tierOfQuality } from "../../../domain/data/items/tierNames.js";

export function MoveButton({ move, disabled, onClick, onInspect }) {
  const color = QUALITY_COLOR[move.quality] || "var(--text)";
  return (
    <div
      className="mobile-duel-control move-button-1"
      onClick={disabled ? undefined : onClick} data-on={Boolean(disabled)} style={{ border: `1px solid ${color}` }}
    >
      {/* 右上角"察看"：点它只看详情、不出招 */}
      <span onClick={(e) => { e.stopPropagation(); onInspect?.(); }}
        title="详细察看"
        style={{ position: "absolute", top: 2, right: 5, fontSize: "var(--fs-xs)", color: "var(--text-dim)", cursor: "pointer" }}>ⓘ</span>
      <div style={{ fontSize: "var(--fs-2xs)", color }}>{TYPE_ICON[move.type]} {tierNameOf("martial", tierOfQuality(move.quality))}</div>
      <div style={{ fontSize: "var(--fs-md)", color: "var(--text)", marginTop: 2 }}>{move.name}</div>
      <div style={{ fontSize: "var(--fs-2xs)", color: "var(--text-dim)", marginTop: 2 }}>耗能{move.energyCost}</div>
    </div>
  );
}
