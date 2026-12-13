// 赴约见面后的事务抉择条：UI 不直连 domain/rules（ratchet 红线），经 store 层转一手。
import { agendaButtons, agendaScene } from "../domain/rules/letters/rendezvousAgenda.js";
import { partingView } from "../domain/rules/letters/rendezvousParting.js";

export function selectAgendaChoice(state) {
  const scene = agendaScene(state);
  if (!scene) return null;
  return { id: scene.rdv.id, npc: scene.rdv.npcName, label: scene.agenda.label, text: scene.agenda.text, buttons: agendaButtons(scene) };
}

// 选成字符串再解析：zustand v5 无比较函数，返回新对象会每帧重渲
// 赴约辞行条：约好的这一日到了、对方在约定处打算告别（rendezvousParting.partingView）。JSON 串作 key，省重渲。
export function selectPartingKey(state) {
  const view = partingView(state);
  return view ? JSON.stringify(view) : "";
}

export function selectAgendaChoiceKey(state) {
  const view = selectAgendaChoice(state);
  return view ? JSON.stringify(view) : "";
}

// 交易叠加赴约货：与底栏抉择条同源，直接从 agendaScene 派生——玩家在约定处、约主在场、看货事务待表态，
// 且正在交易的就是这位约主，才在交易栏顶行叠一件现价货（isAgendaWare 标记、不写进 NPC 真实家当、禁端详）。
// 购买走 chooseAgenda(rdvId, "accept", "trade")，与底栏同一份 settleAgenda 账。
export function selectAgendaWareOverlay(state, npcName) {
  const scene = agendaScene(state);
  if (!scene || !npcName || scene.rdv.npcName !== npcName || scene.agenda.kind !== "wares" || !scene.offer?.item) return null;
  return { rdvId: scene.rdv.id, item: scene.offer.item, price: scene.offer.price, label: scene.agenda.label || "看货" };
}
