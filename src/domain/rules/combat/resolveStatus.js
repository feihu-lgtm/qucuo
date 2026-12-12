import { random } from "../../../utils/rng.js";
import { statusChanceBonus, statusResistBonus } from "./martialDims.js";
import { statusAdjV2 } from "./martialCombat.js";

// attacker / defender 可选：COOK-12 厨艺功法对既有状态的触发率加成与抗性（缺省时逐字不变）
export function rollStatusApply(move, attacker = null, defender = null) {
  // PR B：十八功单位淬毒施加 + 毒术药理 / 1000、全异常抗性 + 内功 / 1000（裸单位恰为 0）
  const adj = (status, chance) => Math.max(0, Math.min(1, chance + statusChanceBonus(attacker, status) - statusResistBonus(defender, status) + statusAdjV2(attacker, defender, status)));
  if (move.confuseChance && random() < adj("气乱", move.confuseChance)) return "气乱";
  if (move.applyStatus) {
    const status = typeof move.applyStatus === "string" ? move.applyStatus : move.applyStatus.name;
    const chance = move.statusChance ?? move.applyStatus.chance ?? 1;
    if (random() < adj(status, chance)) return status;
  }
  return null;
}
