// 灶房门口（起灶统一 W4-1）：旧六格烹饪台撤除后，灶房建筑屏只做入灶的门面——
// 老孙学灶帖（只在老孙饭馆后厨）、开灶迎客、灶事簿。做菜、上菜、副厨都在起灶外壳的面板里。
// 零内联样式：版式全用 kitchenMode.css 的 km- 类。
import React, { useState } from "react";
import { Overlay, Header } from "./common.jsx";
import { openKitchenAffairs } from "../../../store/sessionUiStore.js";
import { useGameStore } from "../../../store/gameStore.js";
import { stoveSessionView } from "../../../store/kitchen/stoveSessionView.js";
import { kitchenEntriesAt } from "../../../store/kitchen/entryView.js";
import { useKitchenEntryLineHandlers } from "../../../app/hooks/kitchen/useKitchenEntryLineHandlers.js";
import { useKitchenState } from "../../panels/kitchen/useKitchenMode.js";
import { openStovePanel } from "../../panels/kitchen/stove/stoveUi.js";
import "../../panels/kitchen/kitchenMode.css";

export default function KitchenDoorScreen({ building, inline, onClose, lead = null }) {
  const atStove = useGameStore((s) => stoveSessionView(s).atStove);
  const state = useKitchenState();
  const entry = kitchenEntriesAt(state).find((e) => e.building.id === building?.id);
  const { handleKitchenQuickEnter } = useKitchenEntryLineHandlers();
  const [pending, setPending] = useState(false);
  const [warn, setWarn] = useState("");
  const enter = async () => {
    setPending(true); setWarn("");
    try {
      const result = await handleKitchenQuickEnter(building?.id);
      if (result.ok) { onClose?.(); openStovePanel("cook"); }
      else setWarn(result.refuse);
    } catch { setWarn("没能起灶，请稍后再试。"); }
    finally { setPending(false); }
  };
  return (
    <Overlay onClose={onClose} inline={inline}>
      <Header name={building?.name || "灶房"} onClose={onClose} />
      <div className="km-enter" data-testid="kitchen-door">
        <button type="button" className="km-btn" data-variant="primary" disabled={atStove || pending || !entry?.enabled}
          onClick={enter}>{atStove ? "已在灶前" : pending ? "正在起灶…" : entry?.label || "起灶做菜"}</button>
        <span className="km-note">{atStove ? "已在灶前，可从主厨与备餐继续做菜上席。" : !entry ? "这口灶不在眼前，先走到灶房或前屋。" : entry.reason || "起灶后直接选料做菜，做好的菜可在备餐上席，也可自吃、分赠或打包。"}</span>
        {warn && <p className="km-note" role="alert">{warn}</p>}
        {lead}
        <button type="button" className="km-btn" onClick={() => openKitchenAffairs("pouch")}>灶事簿 · 酒窖与食材袋</button>
      </div>
    </Overlay>
  );
}
