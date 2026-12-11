// 「女眷一次卡」与亲密篇幅（小狐狸钦定：卡由玩家自己决定用不用；亲密互动的篇幅可选）。
// 输入栏上方一条，与市井恶行抉择同一位置：
//   · 弹问：发出一句亲密举动、对方好感没到、身上有卡时，这一句先停住——亮卡发出 / 不用卡照常说 / 再想想；
//   · 主动用：身上有卡时一枚「亮卡待用」签，点亮后下一句发出时附上亮卡；
//   · 篇幅：私密现场里、或正要亮卡时，亲密段落的字数四档可选，写进 apiCfg.intentBudgets.INTIMATE（设置页同一项）。
// 只读 store，动作交上层 act，不直写游戏状态。
import { useGameStore } from "../../store/gameStore.js";
import {
  setApiCfg, setInputCapsule, setTicketArmed, setTicketPrompt, useSessionUi,
} from "../../store/sessionUiStore.js";
import { hasIntimateTicket, INTIMATE_TICKET_NAME, withTicketMark } from "../../store/intimateTicketView.js";
import "./intimateTicketBar.css";

export const INTIMATE_LENGTHS = Object.freeze([["短", 300], ["中", 600], ["长", 1000], ["尽兴", 1800]]);
export const DEFAULT_INTIMATE_LENGTH = 500;

function LengthChips() {
  const cur = useSessionUi((s) => s.apiCfg?.intentBudgets?.INTIMATE ?? DEFAULT_INTIMATE_LENGTH);
  const pick = (val) => setApiCfg((cfg) => ({ ...cfg, intentBudgets: { ...(cfg?.intentBudgets || {}), INTIMATE: val } }));
  return (
    <div className="itk-lengths" role="radiogroup" aria-label="亲密篇幅">
      <span className="itk-label">篇幅</span>
      {INTIMATE_LENGTHS.map(([label, val]) => (
        <button type="button" key={val} role="radio" aria-checked={cur === val} className="itk-chip" data-on={cur === val}
          title={`亲密段落约 ${val} 字`} onClick={() => pick(val)}>{label}<small>{val}</small></button>
      ))}
    </div>
  );
}

export default function IntimateTicketBar({ act }) {
  const nsfwOn = useSessionUi((s) => s.nsfwOn);
  const prompt = useSessionUi((s) => s.ticketPrompt);
  const armed = useSessionUi((s) => s.ticketArmed);
  const holding = useGameStore((s) => hasIntimateTicket(s.inv));
  const inScene = useGameStore((s) => Boolean(s.varTree?.世界?.私密现场?.npc));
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
        <LengthChips />
        <div className="itk-actions">
          <button type="button" className="itk-btn" data-variant="gold" onClick={() => send(withTicketMark(prompt.text))}>亮卡发出</button>
          <button type="button" className="itk-btn" onClick={() => send(prompt.text)}>不用卡，照常说</button>
          <button type="button" className="itk-btn" data-variant="ghost" onClick={() => setTicketPrompt(null)}>再想想</button>
        </div>
      </div>
    );
  }

  if (!holding && !inScene) return null;
  return (
    <div className="itk-bar itk-slim" data-part="ticket-slim">
      {holding && (
        <button type="button" className="itk-arm" data-on={armed} aria-pressed={armed}
          title={armed ? "下一句发出时亮卡；再点一下收起" : `点亮后，下一句发出时亮出「${INTIMATE_TICKET_NAME}」`}
          onClick={() => setTicketArmed(!armed)}>
          <span className="itk-arm-card" aria-hidden="true" />
          {armed ? "下一句亮卡" : "亮卡待用"}
        </button>
      )}
      {(inScene || armed) && <LengthChips />}
    </div>
  );
}
