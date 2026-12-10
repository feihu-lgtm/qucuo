// 灶房门口（起灶统一 W4-1）：旧六格烹饪台撤除后，灶房建筑屏只做入灶的门面——
// 老孙学灶帖（只在老孙饭馆后厨）、开灶迎客、灶事簿。做菜、上菜、副厨都在起灶外壳的面板里。
// 零内联样式：版式全用 kitchenMode.css 的 km- 类。
import React from "react";
import { Overlay, Header } from "./common.jsx";
import { openKitchenAffairs } from "../../../store/sessionUiStore.js";
import { useGameStore } from "../../../store/gameStore.js";
import { stoveSessionView } from "../../../store/kitchen/stoveSessionView.js";
import "../../panels/kitchen/kitchenMode.css";

export default function KitchenDoorScreen({ building, inline, onClose, onEnterKitchen, lead = null }) {
  const atStove = useGameStore((s) => stoveSessionView(s).atStove);
  return (
    <Overlay onClose={onClose} inline={inline}>
      <Header name={building?.name || "灶房"} onClose={onClose} />
      <div className="km-enter" data-testid="kitchen-door">
        {lead}
        <button type="button" className="km-btn" data-variant="primary" disabled={atStove || typeof onEnterKitchen !== "function"}
          onClick={() => { onEnterKitchen?.(); onClose?.(); }}>{atStove ? "已在灶前" : "开灶迎客"}</button>
        <span className="km-note">开灶后三栏换成灶上视图：右栏主厨做菜、备餐上菜，在场真客人按次序落座。</span>
        <button type="button" className="km-btn" onClick={() => openKitchenAffairs("pouch")}>灶事簿 · 酒窖与食材袋</button>
      </div>
    </Overlay>
  );
}
