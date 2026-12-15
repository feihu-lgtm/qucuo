import React from "react";
import { HpBar, EnergyDots } from "./DuelBars.jsx";
import NpcAvatar from "../../components/NpcAvatar.jsx";
import HitFloats from "./HitFloats.jsx";
import { useHitFx } from "./useHitFx.js";

// 单个战斗单位的状态卡：头像 + 名字 + 血条 + 能量点。
// 挨打抖一下、浮伤害数；倒下墨晕褪色并盖「倒下」印；头像可点开放大（onZoom）。
export default function TeamUnitCard({ unit, color, right, isPlayer = unit.id === "player", onZoom }) {
  const pct = unit.hp[1] > 0 ? (unit.hp[0] / unit.hp[1]) * 100 : 0;
  const { floats, flash } = useHitFx(unit.hp[0], unit.hp[1]);
  const cls = ["dfx-card", right ? "dfx-right" : "", flash === "hit" ? "is-hit" : flash === "heal" ? "is-heal" : "", unit.alive ? "" : "is-down"].filter(Boolean).join(" ");
  return (
    <div className={cls} style={{ marginBottom: 6, textAlign: right ? "right" : "left" }}>
      <HitFloats floats={floats} />
      <div style={{ fontSize: "var(--fs-sm)", color: "var(--text)", marginBottom: 3, display: "inline-flex", alignItems: "center", gap: 6, flexDirection: right ? "row-reverse" : "row" }}>
        {!isPlayer && (
          <NpcAvatar
            name={unit.name} size="xs" inCombat
            className={onZoom ? "dfx-zoomable" : ""}
            onClick={onZoom ? () => onZoom({ name: unit.name }) : undefined}
            title={onZoom ? "点开看立绘" : undefined}
          />
        )}
        <span>{unit.name}{!unit.alive && <span className="dfx-down-seal">倒下</span>}</span>
      </div>
      <HpBar pct={pct} color={color} right={right} />
      <div style={{ fontSize: "var(--fs-2xs)", color: "var(--text-dim)", marginTop: 2 }}>{unit.hp[0]}/{unit.hp[1]}</div>
      <EnergyDots value={unit.energy[0]} color={color} right={right} />
    </div>
  );
}
