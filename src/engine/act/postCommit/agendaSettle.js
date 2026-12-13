// ── 书信赴约言语表态结算（postCommit 处理器，与赌石 dealSettle 同形）──
// 说书人在正文末尾附 <agenda>{id,choice,price,lore}</agenda>，这里按回合落定后的现场重裁：
// 编号要对上待表态的那一约、价钱不低于底价、来路只认头一回、钱不够不成交。裁决与底栏按钮
// 共用 rendezvousAgenda.settleAgenda 同一本账；本步已定情节回合（forcedEvent）结果系统已定，不收标签。
import { applyAgendaTag } from "../../../domain/rules/letters/rendezvousAgenda.js";

export function settleAgendaTag({ agendaResult, state, forcedEvent = false }) {
  if (forcedEvent || !state) return null;
  return applyAgendaTag(state, agendaResult || null);
}
