// 驻灶营业的三栏接入（原生无缝：只在开灶时把三栏换成灶上视图，不弹窗、不换存档）。
//   KitchenCenterBar   江湖栏顶条（开灶时才出现）
//   KitchenLeftColumn  天地栏：开灶时多一面「食客」，可切回「天地」
//   KitchenRightColumn 侠客栏：开灶时多一面「灶台」，可切回「侠客」
// 写入一律走 handlers（app 层 useBuildingHandlers 的五个驻灶处理器 → applyResult），界面不直写状态。
import React, { useMemo, useState } from "react";
import { KitchenBar, KitchenGuests, KitchenStove } from "./KitchenParts.jsx";
import { useKitchenMode, useKitchenState, previewServeScore } from "./useKitchenMode.js";
import { kitchenSelection, useKitchenSelection } from "./kitchenSelection.js";
import { useGameStore } from "../../../store/gameStore.js";
import { stoveSessionView } from "../../../store/kitchen/stoveSessionView.js";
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
  const view = useKitchenMode();
  if (!view.active) return null;
  return <KitchenBar view={view} onExit={handlers?.handleKitchenExit} />;
}

function KitchenLeftColumn({ handlers, children }) {
  const view = useKitchenMode();
  const [face, setFace] = useState(0);
  const guest = useKitchenSelection((s) => s.guest);
  if (!view.active) return children;
  return (
    <>
      <ColumnSwitch labels={["食客", "天地"]} value={face} onChange={setFace} />
      {face === 0
        ? <div className="km-scroll"><KitchenGuests view={view} selected={guest} onSelect={(name) => kitchenSelection.getState().set({ guest: name })} onDraft={handlers?.handleKitchenDraft} /></div>
        : children}
    </>
  );
}

function KitchenRightColumn({ handlers, children }) {
  const view = useKitchenMode();
  const state = useKitchenState();
  const [face, setFace] = useState(0);
  const selection = useKitchenSelection((s) => s);
  const dish = view.menu[selection.dish] || null;
  const preview = useMemo(() => (dish ? previewServeScore(state, {
    techniqueId: dish.techniqueId, cookwareId: selection.cookwareId || view.cookware[0]?.id, flavorId: selection.flavorId, materials: dish.materials,
  }) : null), [state, dish, selection.cookwareId, selection.flavorId, view.cookware]);
  if (!view.active) return children;
  return (
    <>
      <ColumnSwitch labels={["灶台", "侠客"]} value={face} onChange={setFace} />
      {face === 0
        ? (
          <div className="km-scroll">
            <KitchenStove view={view} selection={selection} preview={preview}
              onPick={(patch) => kitchenSelection.getState().set(patch)}
              onServe={handlers?.handleKitchenServe} onSnack={handlers?.handleSuTangSnack} />
          </div>
        )
        : children}
    </>
  );
}

/** 三栏接管槽里的驻灶模式：人在灶前就接管（旧档 active 由契约读作在灶前） */
const kitchenTakeover = Object.freeze({
  id: "kitchen",
  useActive: () => useGameStore((s) => stoveSessionView(s).atStove),
  Left: ({ ctx, children }) => <KitchenLeftColumn handlers={ctx?.handlers}>{children}</KitchenLeftColumn>,
  Right: ({ ctx, children }) => <KitchenRightColumn handlers={ctx?.handlers}>{children}</KitchenRightColumn>,
  CenterBar: ({ ctx }) => <KitchenCenterBar handlers={ctx?.handlers} />,
});

export { KitchenCenterBar, KitchenLeftColumn, KitchenRightColumn, kitchenTakeover };
