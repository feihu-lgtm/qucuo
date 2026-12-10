// 苏唐线门面（起灶统一·契约）：苏唐在不在队、小吃库、点将明日、黄历。只读，空档给默认值。
import { readStove, readAlmanac } from "../../domain/rules/kitchen/qizaoLedger.js";
import { isSuTangAvailable } from "../../domain/rules/companion/companionAnimals.js";

export function suTangLedgerView(state) {
  const s = readStove(state?.varTree);
  return {
    present: isSuTangAvailable(state?.companionState), // 在队口径：解锁有档案、未派守别处
    snacks: s.snackStore,
    draft: s.draft,
    almanac: readAlmanac(state?.varTree).pages,
  };
}
