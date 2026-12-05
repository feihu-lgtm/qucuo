// BATTLE-2：市井恶行的抉择条——与路遇「可行之事」同一位置、同一形态。
// 三条路：见义勇为 / 袖手旁观 / 助纣为虐（未成年受害、调戏欺辱时不给）。选了即了结这桩事。
import { useGameStore } from "../../store/gameStore.js";
import { crimeHereView } from "../../store/crimeView.js";
import { Button } from "../primitives/index.js";

export default function CrimeEventBar({ onChoose }) {
  // 订阅账本、所在地与内层房，任何一个变了都重算
  useGameStore((s) => s.varTree?.世界?.市井恶行?.active);
  useGameStore((s) => s.room?.name);
  useGameStore((s) => s.innerRoomName);
  const view = crimeHereView();
  if (!view?.choices?.length) return null;
  return (
    <div className="center-confirm-bar center-confirm-bar--duel" data-part="crime-event-bar">
      <span className="center-confirm-text">怎么办</span>
      {view.choices.map((c) => (
        <Button variant="chrome" font="native" key={c.key} type="button" title={c.note} onClick={() => onChoose?.(c.key)}>
          {c.label}
        </Button>
      ))}
    </div>
  );
}
