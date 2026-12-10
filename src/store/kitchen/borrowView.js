// 借灶线门面（起灶统一·契约）：这口灶借到没有、门槛差事接了没有。只读，空档给默认值。
import { readBorrow } from "../../domain/rules/kitchen/qizaoLedger.js";

export function borrowStateView(state, kitchenId) {
  const b = readBorrow(state?.varTree);
  const id = typeof kitchenId === "string" ? kitchenId : "";
  return { borrowed: Boolean(id && b.borrowed[id]), pending: Boolean(id && b.pending[id]) };
}
