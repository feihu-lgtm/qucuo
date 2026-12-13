// 赴约见面后的事务抉择条：UI 不直连 domain/rules（ratchet 红线），经 store 层转一手。
import { agendaButtons, agendaScene, playerAtRdv, waresOffer } from "../domain/rules/letters/rendezvousAgenda.js";

export function selectAgendaChoice(state) {
  const scene = agendaScene(state);
  if (!scene) return null;
  return { id: scene.rdv.id, npc: scene.rdv.npcName, label: scene.agenda.label, text: scene.agenda.text, buttons: agendaButtons(scene) };
}

// 选成字符串再解析：zustand v5 无比较函数，返回新对象会每帧重渲
export function selectAgendaChoiceKey(state) {
  const view = selectAgendaChoice(state);
  return view ? JSON.stringify(view) : "";
}

// 交易叠加赴约货（书信赴约闭环 PR1，§4）：赴约 met 且看货事务 open 时，该 NPC 交易栏顶部
// 纯视图层叠一件七折货（isAgendaWare 标记、不写进 NPC 真实家当、禁端详按钮）。
// 购买走 chooseAgenda(rdvId, "accept", "trade")，与底栏同一份 settleAgenda 账。
export function selectAgendaWareOverlay(state, npcName) {
  const list = state?.varTree?.世界?.约会;
  if (!Array.isArray(list) || !npcName) return null;
  const rdv = list.find((r) => r.npcName === npcName && r.status === "met"
    && r.agendaStatus === "open" && r.agenda?.kind === "wares");
  if (!rdv) return null;
  // 与底栏同一份现场口径：玩家须在约定地点、约主 NPC 须在同房在场，
  // 否则叠加栏能看不能买（settleAgenda 的 agendaScene 位置校验会静默拒）。
  if (!playerAtRdv(state, rdv)) return null;
  if (!(state?.room?.npcs || []).some((n) => n?.name === npcName)) return null;
  const offer = waresOffer(rdv);
  if (!offer?.item) return null;
  return { rdvId: rdv.id, item: offer.item, price: offer.price, label: rdv.agenda.label || "看货" };
}
