// 战利品门槛（B16）：只有"见真章"的局才掉东西掉钱——生死战（lethal）、宿敌战、
// 敌对战斗。菜单点的普通「切磋」是点到为止，赢了不再顺走对方随身物和银两。
// 判据与开战入口的标记一一对应：lethal 走 duelPending 复制进 npc 对象的 lethal
// 标志；敌对/悬赏/任务敌由数据侧 hostile 或 tag 标出；宿敌战查宿敌谱；惹毛的
// NPC（生气状态.escalated，会走强制决斗通道）也算敌对。
import { isActiveNemesisNpc } from "../nemesis/nemesisEngine.js";

export function duelSpoilsAllowed(state, npc, { lethal = false } = {}) {
  if (!npc?.name) return false;
  if (lethal || npc.lethal) return true;
  if (npc.hostile || npc.tag) return true;
  if (isActiveNemesisNpc(state?.varTree, npc)) return true;
  if (state?.varTree?.角色?.[npc.name]?.生气状态?.escalated) return true;
  return false;
}
