// COOK-7/8 可玩界面「灶事簿」：溪边酒窖 / 食材袋（新鲜度与双出口、余味定星）/ 请厨差事与围炉夜话。
// ModalShell screen 档，从江湖栏原位拉起（CenterPanel 挂，动作走 buildingHandlers）；开合态在 sessionUiStore。
import React, { useMemo } from "react";
import ModalShell from "../../primitives/ModalShell.jsx";
import { useGameStore } from "../../../store/gameStore.js";
import { closeKitchenAffairs, openKitchenAffairs, useSessionUi } from "../../../store/sessionUiStore.js";
import { errandView, pouchFreshView, yuweiView } from "../../../store/kitchenAffairsView.js";
import { CellarTab, PouchTab } from "./CellarPouchTabs.jsx";
import { ErrandTab } from "./ErrandTab.jsx";
import { FoodNetworkTab } from "../foodNetwork/FoodNetworkTab.jsx";
import "./kitchenAffairs.css";

const TABS = [["cellar", "溪边酒窖"], ["pouch", "食材袋与定星"], ["errand", "请厨差事 · 围炉夜话"], ["network", "食业网"]];

function KitchenAffairsBody({ tab, state, handlers }) {
  const pouch = useMemo(() => (tab === "pouch" ? pouchFreshView(state) : null), [tab, state]);
  const yuwei = useMemo(() => (tab === "pouch" ? yuweiView(state) : null), [tab, state]);
  const errand = useMemo(() => (tab === "errand" ? errandView(state) : null), [tab, state]);
  if (tab === "cellar") return <CellarTab state={state} onCellar={handlers.handleCellar} />;
  if (tab === "network") return <FoodNetworkTab state={state} handlers={handlers} />;
  if (tab === "pouch") return <PouchTab pouch={pouch} yuwei={yuwei} onCompost={handlers.handleCompost} onDarkCook={handlers.handleDarkCook} />;
  return <ErrandTab view={errand} onFood={handlers.handleFoodNetwork} />;
}

function KitchenAffairsTabs({ tab }) {
  return (
    <div className="ka-tabs" role="tablist" aria-label="灶事簿页签">
      {TABS.map(entry => <button type="button" role="tab" key={entry[0]} className="ka-tabbtn" aria-selected={entry[0] === tab} onClick={() => openKitchenAffairs(entry[0])}>{entry[1]}</button>)}
    </div>
  );
}

function KitchenAffairsScreen({ handlers = {} }) {
  const tab = useSessionUi((s) => s.kitchenAffairsTab);
  const varTree = useGameStore((s) => s.varTree);
  const room = useGameStore((s) => s.room);
  const innerRoomName = useGameStore((s) => s.innerRoomName);
  const char = useGameStore((s) => s.char);
  const time = useGameStore((s) => s.time);
  const inv = useGameStore((s) => s.inv);
  const flags = useGameStore((s) => s.flags);
  const companionState = useGameStore((s) => s.companionState);
  const questProgress = useGameStore((s) => s.questProgress);
  const deposit = useGameStore((s) => s.deposit);
  const state = useMemo(() => ({ varTree, room, innerRoomName, char, time, inv, flags, companionState, questProgress, deposit }),
    [varTree, room, innerRoomName, char, time, inv, flags, companionState, questProgress, deposit]);
  if (!tab) return null;
  return (
    <ModalShell title="灶事簿" onClose={closeKitchenAffairs} layer="screen" panelClassName="kitchen-affairs-panel" headerExtra={<KitchenAffairsTabs tab={tab} />}>
      <KitchenAffairsBody tab={tab} state={state} handlers={handlers} />
    </ModalShell>
  );
}

export { KitchenAffairsBody, KitchenAffairsScreen };
