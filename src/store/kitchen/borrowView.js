// 借灶线门面（起灶统一·契约 / 线 6）：这口灶借到没有、门槛差事接了没有、前屋是谁、是否站在溪边酒窖灶区。
// 只读，空档给默认值。
import { readBorrow } from "../../domain/rules/kitchen/qizaoLedger.js";
import { atCellar } from "../../domain/rules/kitchen/cellarBrewing.js";
import { borrowRuleOf, frontRoomOf, probeBorrow } from "../../domain/rules/kitchen/kitchenBorrow.js";

export function borrowStateView(state, kitchenId) {
  const b = readBorrow(state?.varTree);
  const id = typeof kitchenId === "string" ? kitchenId : "";
  return { borrowed: Boolean(id && b.borrowed[id]), pending: Boolean(id && b.pending[id]) };
}

export function borrowDetailView(state, kitchenId) {
  const base = borrowStateView(state, kitchenId);
  const rule = borrowRuleOf(kitchenId);
  const probe = probeBorrow(state, kitchenId);
  return { ...base, rule, probe };
}

export function frontRoomView(buildingOrId, districtName = null) {
  return frontRoomOf(buildingOrId, districtName);
}

export function atCellarView(state) {
  return atCellar(state);
}
