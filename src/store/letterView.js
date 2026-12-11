// MAIL-2 信箱视图（设计稿 §11.2）：频道标签与包袱角标——给书信面板读，不直连 domain/rules 的事由表。
// 老信无 channel / reason 视作 daily_bond 寒暄；寒暄不挂标签（与旧信箱外观一致）。只读不写。
import { isPresentPerson } from "../domain/rules/companion/presentPeople.js";
import { isTravelingWithYou } from "../domain/rules/companion/companion.js";
import { LETTER_CHANNELS, LETTER_REASONS, letterChannelOf } from "../domain/rules/letters/reasons.js";
import { questNudgeBadges } from "../domain/rules/letters/questNudge.js";
import { inviteAnswerable } from "../domain/rules/letters/questInvite.js";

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

// MAIL-3 任务栏「来信催促」角标：{ [questId]: { level, npcName, summary, read } }，推进一段即消
export const questNudgeBadgesOf = (varTree, questProgress) => questNudgeBadges(varTree, questProgress);

// MAIL-4 邀约信：这一条线程来信能否在信里作答（三按钮），按信箱里的同一封信与邀约账判定
export function inviteAnswerableOf(varTree, msg, time) {
  if (!msg?.letterId || msg.reason !== "invite") return false;
  const letter = (varTree?.世界?.来信箱 || []).find((l) => l?.letterId === msg.letterId);
  return Boolean(letter) && inviteAnswerable(varTree, letter, time);
}

// 此人是否正随你同行：书信页据此不给写信框、不显示约定（人就在身边，有话当面说）
export const travelingWithYouOf = (state, name) => isTravelingWithYou(state?.companionState, name);
// 对方此刻就在同一个房间（本地人、随行、留守在此）：当面说、当面送，不走飞鸽
export const presentWithYouOf = (state, name) => isPresentPerson({ room: state?.room, innerRoomName: state?.innerRoomName, companionState: state?.companionState }, name);
