// 起灶外壳的中栏顶条与栏面切换（起灶统一 W4-1 收口）：旧驻灶三栏的左右两栏已由 StoveShell 接管撤除，
// 这里只留外壳借用的两件：
//   ColumnSwitch      左右栏「灶房 | 天地」「灶务 | 侠客」两面切换
//   KitchenCenterBar  中栏顶条：人在灶前才出现；野炊时换成篝火顶条，收灶改走野炊处理器
// 写入一律走 handlers（各线处理器 → applyResult），界面不直写状态。
import React, { useMemo } from "react";
import { useGameStore } from "../../../store/gameStore.js";
import { kitchenModeView } from "../../../store/kitchenView.js";
import { campSessionView } from "../../../store/kitchen/campView.js";
import { stoveSessionView } from "../../../store/kitchen/stoveSessionView.js";
import { CampBar, KitchenBar } from "./KitchenParts.jsx";
import { useKitchenState } from "./useKitchenMode.js";
import "./kitchenMode.css";

function ColumnSwitch({ labels, value, onChange }) {
  return (
    <div className="km-switch" role="tablist" aria-label="驻灶视图">
      {labels.map(label => (
        <button type="button" role="tab" key={label} className="km-switch-tab" aria-selected={value === labels.indexOf(label)}
          onClick={() => onChange(labels.indexOf(label))}>{label}</button>
      ))}
    </div>
  );
}

function KitchenCenterBar({ handlers }) {
  const state = useKitchenState();
  const atStove = useGameStore((s) => stoveSessionView(s).atStove);
  const camp = useMemo(() => campSessionView(state), [state]);
  const view = useMemo(() => kitchenModeView(state), [state]);
  if (!atStove) return null;
  if (camp.camping) return <CampBar camp={camp} onExtinguish={handlers?.handleCampExtinguish} />;
  return <KitchenBar view={view} onExit={handlers?.handleKitchenExit} />;
}

export { ColumnSwitch, KitchenCenterBar };
