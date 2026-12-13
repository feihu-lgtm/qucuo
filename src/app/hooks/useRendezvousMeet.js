// 书信赴约见面戏：世界规则见面时只落事实标头，并挂一条「本步已定情节」待办（pendingRdvMeets）。
// 这里由持有 act 的钩子在调度器空闲时发一回合主叙事——人设、在场名册、文风规则全走主回合原有上下文，
// 不另起说书调用。发起前按最新现场复核：这一约仍待表态且玩家仍在约定处，否则作废。
import { useEffect } from "react";
import { gameStore } from "../../store/gameStore.js";
import { setPendingRdvMeets, useSessionUi } from "../../store/sessionUiStore.js";
import { agendaScene } from "../../domain/rules/letters/rendezvousAgenda.js";

export function rdvMeetStillOpen(state, rdvId) {
  return agendaScene(state)?.rdv?.id === rdvId;
}

export function useRendezvousMeet({ act, dispatch }) {
  const pending = useSessionUi((s) => s.pendingRdvMeets);
  useEffect(() => {
    if (!Array.isArray(pending) || !pending.length || !act || !dispatch) return;
    const [beat, ...rest] = pending;
    setPendingRdvMeets(rest);
    dispatch("rdvMeet", () => {
      if (!beat?.forcedEvent || !rdvMeetStillOpen(gameStore.getState(), beat.rdvId)) return undefined;
      return act(`赴约 ${beat.npcName}`, [], { forcedEvent: beat.forcedEvent, forcedEventNpc: beat.npcName, keepUndo: true });
    });
  }, [pending, act, dispatch]);
}
