import { random } from "../../../utils/rng.js";
import { accuracyBonus, dodgeBonus } from "./martialDims.js";
import { v2Of, dodgeChanceV2 } from "./martialCombat.js";

// 掷一次闪避（无闪避几率时不消耗随机数）。攻招硬碰时先手致死判定要先知道这一下闪没闪开，
// 掷出的结果交回 applyDodgeResult 复用，不重掷（Devin Review）。
export function rollDodge(defender, attacker) {
  // MARTIAL-1 接缝：耳功加成闪避概率（无 martialDims 时恰为 +0，random 消费序列不变）
  // COOK-12：对手的功法命中（accuracyBonus）压低闪避率；无功法时恰为 0
  // PR B 耳功·闪身：十七功单位读耳功绝对值，钳 [0, 0.60]
  const chance = v2Of(defender)
    ? dodgeChanceV2(defender, accuracyBonus(attacker))
    : (defender.move.dodgeChance ?? 0) + dodgeBonus(defender) - accuracyBonus(attacker);
  return chance > 0 && random() < chance;
}

// 十七功单位本回合确有来袭（伤害、状态、印记）才掷闪身——不空掷随机数，也不空记「闪身避开」
const hasIncoming = (result, tag) => (result[`damageTo${tag}`] || 0) > 0 || !!result[`statusAppliedTo${tag}`]
  || !!result[`markAppliedTo${tag}`] || (result[`markDetonatedOn${tag}`] || 0) > 0;

export function applyDodgeResult(result, defender, defenderTag, attacker, attackerTag, markSources = {}, preRolled = undefined) {
  const skip = preRolled === undefined && v2Of(defender) && !hasIncoming(result, defenderTag);
  const dodged = skip ? false : preRolled === undefined ? rollDodge(defender, attacker) : preRolled;
  if (!dodged) return;
  // PR B：被闪开的看破作废；闪身方自己的卸劲反手不成立（没架上），对方打在闪身方身上的卸劲也落空
  if (result[`crit${attackerTag}`]) result[`crit${attackerTag}`] = false;
  if (result[`softCounter${attackerTag}`]) result[`softCounter${attackerTag}`] = 0;
  const ownSoft = result[`softCounter${defenderTag}`] || 0;
  if (ownSoft) {
    result[`damageTo${attackerTag}`] = Math.max(0, (result[`damageTo${attackerTag}`] || 0) - ownSoft);
    result[`softCounter${defenderTag}`] = 0;
  }
  // 闪身方架招的反打（招式自带反击比率 / 二倍反弹）随未架住一并撤销，回气也不该到账
  const ownBlockCounter = result[`blockCounter${defenderTag}`] || 0;
  if (ownBlockCounter) {
    result[`damageTo${attackerTag}`] = Math.max(0, (result[`damageTo${attackerTag}`] || 0) - ownBlockCounter);
    result[`blockCounter${defenderTag}`] = 0;
    result.counterTriggered = false;
  }
  const ownBlockEnergy = result[`blockEnergy${defenderTag}`] || 0;
  if (ownBlockEnergy) {
    result[`energyDelta${defenderTag}`] -= ownBlockEnergy;
    result[`blockEnergy${defenderTag}`] = 0;
  }
  if (result[`counterSuccess${defenderTag}`]) {
    result[`counterSuccess${defenderTag}`] = false;
    result.counterTriggered = false;
  }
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
    const attackerBlockEnergy = result[`blockEnergy${attackerTag}`] || 0;
    if (attackerBlockEnergy) {
      result[`energyDelta${attackerTag}`] -= attackerBlockEnergy;
      result[`blockEnergy${attackerTag}`] = 0;
    }
  }
  result.notes.push("闪身避开");
}
