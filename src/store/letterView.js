// MAIL-2 信箱视图（设计稿 §11.2）：频道标签与包袱角标——给书信面板读，不直连 domain/rules 的事由表。
// 老信无 channel / reason 视作 daily_bond 寒暄；寒暄不挂标签（与旧信箱外观一致）。只读不写。
import { LETTER_CHANNELS, LETTER_REASONS, letterChannelOf } from "../domain/rules/letters/reasons.js";

// 一封来信的标签：{ label, tone }；寒暄返回 null。tone 给样式区分（急报丧讯 urgent、事务 affairs、主动 active）。
export function letterTagOf(entry) {
  const { reason, channel, quota } = letterChannelOf(entry);
  if (reason === "chitchat") return null;
  return { label: LETTER_REASONS[reason]?.label || LETTER_CHANNELS[channel].label, tone: quota };
}

// 联系人列表用：每人最近一封带事由的未读来信的标签（有多封取优先级最高者）。
export function contactTagsOf(varTree) {
  const inbox = varTree?.世界?.来信箱 || [];
  const best = {};
  for (const letter of inbox) {
    if (!letter?.npcName || letter.read) continue;
    const tag = letterTagOf(letter);
    if (!tag) continue;
    const pr = LETTER_REASONS[letterChannelOf(letter).reason].priority;
    if (!best[letter.npcName] || pr < best[letter.npcName].pr) best[letter.npcName] = { ...tag, pr };
  }
  return Object.fromEntries(Object.entries(best).map(([name, { label, tone }]) => [name, { label, tone }]));
}
