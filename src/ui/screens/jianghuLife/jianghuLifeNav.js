// 江湖一生总账与人物关系页的双向跳转。两张浮层同在 screen-high 档，同档靠 GlobalOverlays 的 DOM 顺序
// 决定谁压在上面（总账排在人物关系之前）：
//   人物关系 → 总账：先关人物关系页再开总账，否则总账会被压在人物关系页底下；
//   总账「备礼登门」→ 人物关系：总账留着，人物关系页定位到对方、叠在总账上面，送完礼关掉即回总账。
import { OVERLAY, closeOverlay, openOverlay } from "../../../store/uiStore.js";
import { setCharacterPageTarget } from "../../../store/sessionUiStore.js";

export function openLedgerFromCharacterPage() {
  closeOverlay(OVERLAY.CHARACTER_PAGE);
  setCharacterPageTarget(null);
  openOverlay(OVERLAY.JIANGHU_LIFE);
}

export function openCharacterFromLedger(row) {
  setCharacterPageTarget(row?.counterpart || null);
  openOverlay(OVERLAY.CHARACTER_PAGE);
}
