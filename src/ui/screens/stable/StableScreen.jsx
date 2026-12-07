// PAOMA-2 马厩面板：ModalShell screen 档，从江湖栏原位拉起（CenterPanel 挂载，动作走 buildingHandlers.handlePaomaStable）；
// 开合态在 sessionUiStore。顶条显示当前出赛马与赛马加成，接跑马会期的四段策略赛口径（同 mountRaceBonus）。
import React, { useMemo } from "react";
import ModalShell from "../../primitives/ModalShell.jsx";
import { useGameStore } from "../../../store/gameStore.js";
import { closeStable, useSessionUi } from "../../../store/sessionUiStore.js";
import { paomaStableView } from "../../../store/paomaStableView.js";
import { StableHorses, StableSources } from "./StableParts.jsx";
import "./stable.css";

function StableBody({ view, onStable }) {
  return (
    <div className="st-body">
      <div className="st-strip">
        <span>出赛马 <b className="st-gold">{view.activeLabel || "未备"}</b></span>
        {view.activeLabel && <span>赛马加成 {view.activeBonus >= 0 ? "+" : ""}{view.activeBonus}</span>}
        <span className="st-dim">第 {view.day} 日</span>
      </div>
      <div className="st-cols">
        <StableHorses view={view} onStable={onStable} />
        <StableSources view={view} onStable={onStable} />
      </div>
    </div>
  );
}

function StableScreen({ handlers = {} }) {
  const open = useSessionUi((s) => s.stableOpen);
  const varTree = useGameStore((s) => s.varTree);
  const room = useGameStore((s) => s.room);
  const char = useGameStore((s) => s.char);
  const time = useGameStore((s) => s.time);
  const inv = useGameStore((s) => s.inv);
  const flags = useGameStore((s) => s.flags);
  const questProgress = useGameStore((s) => s.questProgress);
  const view = useMemo(() => (open ? paomaStableView({ varTree, room, char, time, inv, flags, questProgress }) : null),
    [open, varTree, room, char, time, inv, flags, questProgress]);
  if (!open || !view) return null;
  return (
    <ModalShell title="马厩" onClose={closeStable} layer="screen" className="stable-modal-root" panelClassName="stable-panel">
      <StableBody view={view} onStable={handlers.handlePaomaStable} />
    </ModalShell>
  );
}

export { StableBody, StableScreen };
