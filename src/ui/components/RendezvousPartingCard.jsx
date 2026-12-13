// 赴约辞行条：约好的这一日到了时候，对方委婉说了该回去，底栏给两条路——「告别」或「再留一会」，
// 点「再留一会」再展开时长（一个时辰、两个时辰、三个时辰、半日）。也可以直接在输入框跟人说话，辞行条一直在。
// 形态与事务表态条一致，零内联样式；只读 store 视图，点按钮交给上层 duelHandlers.chooseParting。
import { useState } from "react";
import { useGameStore } from "../../store/gameStore.js";
import { selectPartingKey } from "../../store/agendaView.js";

export default function RendezvousPartingCard({ onChoose }) {
  const key = useGameStore(selectPartingKey);
  const [lingerOpen, setLingerOpen] = useState(false);
  if (!key) return null;
  const view = JSON.parse(key);
  const choose = (choice) => { setLingerOpen(false); onChoose?.(view.id, choice); };
  return (
    <div className="footer-action-bar footer-crime-bar footer-agenda-bar" data-part="rendezvous-parting-bar">
      <span className="footer-choice-tag">{`${view.npc}打算告别`}</span>
      <span className="footer-choice-group">
        {lingerOpen ? (
          <>
            {view.linger.map((o) => (
              <button key={o.key} type="button" className="quest-choice-btn footer-crime-btn" data-choice={o.key} onClick={() => choose(o.key)}>
                再留{o.label}
              </button>
            ))}
            <button type="button" className="quest-choice-btn footer-crime-btn" onClick={() => setLingerOpen(false)}>收起</button>
          </>
        ) : (
          <>
            <button type="button" className="quest-choice-btn footer-crime-btn" data-choice={view.farewell.key} onClick={() => choose(view.farewell.key)}>
              {view.farewell.label}
            </button>
            <button type="button" className="quest-choice-btn footer-crime-btn" data-choice="linger" onClick={() => setLingerOpen(true)}>
              再留一会
            </button>
          </>
        )}
      </span>
    </div>
  );
}
