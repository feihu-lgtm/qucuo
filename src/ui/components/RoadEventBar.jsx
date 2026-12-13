// WO-25O：路遇「可行之事」按钮条——底栏一行，与「此处可推进」「行动抉择」同一形态、同一位置。
// 按钮照抄 label 直发进输入通道，与手敲同义完全同路；挂起只在下一
// 句输入内有效，时过境迁自动作废。本组件不碰任何状态直写。
import { useStore } from "zustand";
import { roadEventPendingStore } from "../../features/roadevent/pending.js";

export default function RoadEventBar({ onChoose }) {
  const pending = useStore(roadEventPendingStore, (state) => state.pending);
  if (!pending?.roll?.options?.length) return null;
  const buttons = pending.roll.options.map((option) => (
    <button
      type="button"
      key={option.key}
      className="quest-choice-btn"
      title={option.check ? `${option.check}检定，成败看点数` : "照办即成"}
      onClick={() => onChoose?.(option.label)}
    >
      {option.displayLabel || option.label}
    </button>
  ));
  return (
    <div className="footer-action-bar" data-part="road-event-bar">
      <span className="footer-choice-tag"><span className="dock-mark" data-mark="major" aria-hidden="true">◆</span>可行之事</span>
      {buttons}
    </div>
  );
}
