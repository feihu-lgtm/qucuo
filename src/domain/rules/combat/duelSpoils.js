// 战利品门槛（B16）：只有"见真章"的局才掉东西掉钱——生死战（lethal）、宿敌战、
// 敌对战斗、强制开战（伏击/积怒寻仇在 useForcedDuelNpc 汇入口盖 forcedHostile 戳）。
// 菜单点的普通「切磋」是点到为止，赢了不再顺走对方随身物和银两。
// 判据与开战入口的标记一一对应：lethal 走 duelPending 复制进 npc 对象的 lethal
// 标志；敌对/悬赏/任务敌由数据侧 hostile 或 tag 标出；宿敌战查宿敌谱；
// 强制开战看决斗实例上的 forcedHostile 戳（不读 varTree 生气状态——escalated
// 在状态树里永驻不清，照它判会把之后的友好复战也错算成敌对局）。
import { isActiveNemesisNpc } from "../nemesis/nemesisEngine.js";

export function duelSpoilsAllowed(state, npc, { lethal = false } = {}) {
  if (!npc?.name) return false;
  // spar 是数据侧明写的「点到为止」声明（如黑风寨「交手，点到为止」、擂台比武、
  // 门派试炼切磋）——对手哪怕数据上是敌对者，这场架的性质也是不伤和气的比试，
  // 显式声明高于一切敌对标，不夺物。
  if (npc.spar) return false;
  if (lethal || npc.lethal) return true;
  if (npc.hostile || npc.tag || npc.forcedHostile) return true;
  if (isActiveNemesisNpc(state?.varTree, npc)) return true;
  return false;
}
