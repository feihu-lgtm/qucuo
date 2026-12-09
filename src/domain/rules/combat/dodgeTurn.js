import { random } from "../../../utils/rng.js";
import { accuracyBonus, dodgeBonus } from "./martialDims.js";

// 掷一次闪避（无闪避几率时不消耗随机数）。攻招硬碰时先手致死判定要先知道这一下闪没闪开，
// 掷出的结果交回 applyDodgeResult 复用，不重掷（Devin Review）。
export function rollDodge(defender, attacker) {
  // MARTIAL-1 接缝：耳功加成闪避概率（无 martialDims 时恰为 +0，random 消费序列不变）
  // COOK-12：对手的功法命中（accuracyBonus）压低闪避率；无功法时恰为 0
  const chance = (defender.move.dodgeChance ?? 0) + dodgeBonus(defender) - accuracyBonus(attacker);
  return chance > 0 && random() < chance;
}

export function applyDodgeResult(result, defender, defenderTag, attacker, attackerTag, markSources = {}, preRolled = undefined) {
  const dodged = preRolled === undefined ? rollDodge(defender, attacker) : preRolled;
  if (!dodged) return;
  result[`dodgeSuccess${defenderTag}`] = true;
  result[`damageTo${defenderTag}`] = 0;
  result[`statusAppliedTo${defenderTag}`] = null;
  result[`markAppliedTo${defenderTag}`] = null;
  result[`markDetonatedOn${defenderTag}`] = 0;
  const attackerMarkKey = `markAppliedTo${attackerTag}`;
  const contactMark = markSources.contact?.[attackerTag];
  if (contactMark && result[attackerMarkKey] === contactMark) result[attackerMarkKey] = markSources.move?.[attackerTag] ?? null;
  result[`freezeEnergyTo${defenderTag}`] = false;
  result[`costPenaltyTo${defenderTag}`] = null;
  result[`defenseBroken${defenderTag}`] = false;
  result[`statusSuccess${attackerTag}`] = false;
  if (result[`counterSuccess${attackerTag}`]) {
    result[`counterSuccess${attackerTag}`] = false;
    result.counterTriggered = false;
    result[`energyDelta${attackerTag}`] -= attacker.move.onCounterSuccessEnergyGain ?? 0;
  }
  result.notes.push("闪身避开");
}
