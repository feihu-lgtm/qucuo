// 赴约见面后的事务抉择条：UI 不直连 domain/rules（ratchet 红线），经 store 层转一手。
import { agendaButtons, agendaScene } from "../domain/rules/letters/rendezvousAgenda.js";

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
