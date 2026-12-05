// BATTLE-2 战斗性质语义锁：切磋 spar / 敌对 hostile / 生死相搏 lethal。
// 抬头、倒下说法、结局词、交情加成都按它分流——生死战与敌对局不写「抱拳致意」，也不加交情。
import { isActiveNemesisNpc } from "../nemesis/nemesisEngine.js";

export const FIGHT_WORD = Object.freeze({ spar: "切磋", hostile: "交锋", lethal: "生死相搏" });

export function fightKindOf(npc, { lethal = false, varTree = null } = {}) {
  if (lethal || npc?.lethal || npc?.crimeRole) return "lethal";
  if (npc?.spar) return "spar";
  if (npc?.hostile || npc?.tag || npc?.forcedHostile || isActiveNemesisNpc(varTree, npc)) return "hostile";
  return "spar";
}
