import { random } from "../../../utils/rng.js";
import { statusChanceBonus, statusResistBonus } from "./martialDims.js";

// attacker / defender 可选：COOK-12 厨艺功法对既有状态的触发率加成与抗性（缺省时逐字不变）
export function rollStatusApply(move, attacker = null, defender = null) {
  const adj = (status, chance) => Math.max(0, Math.min(1, chance + statusChanceBonus(attacker, status) - statusResistBonus(defender, status)));
  if (move.confuseChance && random() < adj("气乱", move.confuseChance)) return "气乱";
  if (move.applyStatus) {
    const status = typeof move.applyStatus === "string" ? move.applyStatus : move.applyStatus.name;
    const chance = move.statusChance ?? move.applyStatus.chance ?? 1;
    if (random() < adj(status, chance)) return status;
  }
  return null;
}
