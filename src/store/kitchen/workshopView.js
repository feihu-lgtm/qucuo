// 工坊线门面（起灶统一·契约）：小屋五坊的槽位。只读，空档给默认值。
import { readWorkshop } from "../../domain/rules/kitchen/qizaoLedger.js";

export function workshopSlotsView(state) {
  return { slots: readWorkshop(state?.varTree).slots };
}
