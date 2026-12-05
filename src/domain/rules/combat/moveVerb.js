// 招式的「说法」（BATTLE-1 续）：回气、疗伤、蓄势、防守这类不伤人的招，战报写「运起某招」，
// 不写「以某招打谁」。按招位/路数判（slot/archetype/type），名字只作兜底。
const QUIET_SLOTS = /回气|疗伤|蓄势/;
export function isQuietMove(move) {
  if (!move) return false;
  if (move.type === "防御" || move.name === "无暇他顾") return true;
  if (QUIET_SLOTS.test(`${move.slot || ""}${move.archetype || ""}`)) return true;
  return /回气|调息|吐纳|憩息|装睡|干饭/.test(move.name || "");
}
