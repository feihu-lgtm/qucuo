// 「女眷一次卡」（小狐狸钦定：卡由玩家自己决定用不用）。输入栏上方一条，与市井恶行抉择同一位置：
//   · 弹问：发出一句亲密举动、对方好感没到、身上有卡时，这一句先停住——亮卡发出 / 不用卡照常说 / 再想想；
//   · 已备卡：在物品详情里「主动使用」选了人之后，一枚小签提示对谁备了卡，可收回。
// 亲密篇幅不在这里选，只在设置页「各动作类型篇幅上限·亲密互动」里设。
// 只读 store，动作交上层 act，不直写游戏状态。
import { useGameStore } from "../../store/gameStore.js";
import { setInputCapsule, setTicketArmed, setTicketPrompt, useSessionUi } from "../../store/sessionUiStore.js";
import { hasIntimateTicket, INTIMATE_TICKET_NAME, withTicketMark } from "../../store/intimateTicketView.js";
import "./intimateTicketBar.css";

export default function IntimateTicketBar({ act }) {
  const nsfwOn = useSessionUi((s) => s.nsfwOn);
  const prompt = useSessionUi((s) => s.ticketPrompt);
  const armed = useSessionUi((s) => s.ticketArmed);
  const holding = useGameStore((s) => hasIntimateTicket(s.inv));
  if (!nsfwOn) return null;

  if (prompt) {
    const send = (text) => {
      const opts = prompt.opts || {};
      setTicketPrompt(null);
      if (opts.targetHint) setInputCapsule(null);
      if (Object.keys(opts).length) act?.(text, [], opts); else act?.(text);
    };
    return (
      <div className="itk-bar itk-ask" role="alertdialog" aria-label="要不要亮卡" data-part="ticket-ask">
        <div className="itk-ask-text">
          <span className="itk-name">{prompt.npc}</span>
          <span className="itk-dim">好感 {prompt.affection}，还没到亲密的时候（{prompt.threshold}）。要亮出「{INTIMATE_TICKET_NAME}」吗？卡只能用一次，用了她会记一笔。</span>
        </div>
        <div className="itk-actions">
          <button type="button" className="itk-btn" data-variant="gold" onClick={() => send(withTicketMark(prompt.text))}>亮卡发出</button>
          <button type="button" className="itk-btn" onClick={() => send(prompt.text)}>不用卡，照常说</button>
          <button type="button" className="itk-btn" data-variant="ghost" onClick={() => setTicketPrompt(null)}>再想想</button>
        </div>
      </div>
    );
  }

  // 物品详情里「主动使用」备下的卡：一枚小签提示对谁备了卡，点 × 收回（篇幅只在设置页里选）
  if (!armed || !holding) return null;
  const who = typeof armed === "string" ? armed : "";
  return (
    <div className="itk-bar itk-slim" data-part="ticket-armed">
      <span className="itk-arm" data-on="true">
        <span className="itk-arm-card" aria-hidden="true" />
        已备卡{who ? `·对${who}` : ""}：下一句亲密举动时亮出
      </span>
      <button type="button" className="itk-btn" data-variant="ghost" aria-label="收回备下的卡" onClick={() => setTicketArmed(false)}>×</button>
    </div>
  );
}
