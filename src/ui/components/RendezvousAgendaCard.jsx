// 书信之约见上面后，底部抉择区多一行：左侧写明谁、为什么事约你，右侧两个按钮（应下 / 推辞）。
// 形态与市井恶行抉择条一致，零内联样式；只读 store 视图，点按钮交给上层 duelHandlers.chooseAgenda。
import { useGameStore } from "../../store/gameStore.js";
import { selectAgendaChoiceKey } from "../../store/agendaView.js";

export default function RendezvousAgendaCard({ onChoose }) {
  const key = useGameStore(selectAgendaChoiceKey);
  if (!key) return null;
  const view = JSON.parse(key);
  return (
    <div className="footer-action-bar footer-crime-bar footer-agenda-bar" data-part="rendezvous-agenda-bar">
      <span className="footer-choice-tag" title={view.text}>{`赴约·${view.npc}：${view.text}`}</span>
      <span className="footer-choice-group">
        {view.buttons.map((b) => (
          <button key={b.key} type="button" className="quest-choice-btn footer-crime-btn" data-choice={b.key} disabled={b.disabled}
            onClick={() => onChoose?.(view.id, b.key)}>
            {b.label}
          </button>
        ))}
      </span>
    </div>
  );
}
