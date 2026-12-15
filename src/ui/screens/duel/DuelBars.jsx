// 血条 + 气力圆点（纯展示组件，TeamDuelScreen.jsx 也经 DuelScreen 转发复用）。
// 血条两层：实条即刻到位，残影慢半拍追上（动效与配色在 duelFx.css）。

import React from "react";
import "./duelFx.css";

export function HpBar({ pct, color, right = false }) {
  const w = `${Math.max(0, Math.min(100, Number(pct) || 0))}%`;
  return (
    <div className={`dfx-hp${right ? " is-right" : ""}`}>
      <div className="dfx-hp-trail" style={{ width: w }} />
      <div className="dfx-hp-fill" style={{ width: w, background: color }} />
    </div>
  );
}

export function EnergyDots({ value, color, right }) {
  return (
    <div className={`dfx-dots${right ? " is-right" : ""}`}>
      {Array.from({ length: 10 }, (_, i) => (
        <span key={i} className={`dfx-dot${i < value ? " is-on" : ""}`} style={i < value ? { background: color } : undefined} />
      ))}
    </div>
  );
}
