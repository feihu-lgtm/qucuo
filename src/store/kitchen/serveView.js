// 上菜线门面（起灶统一·契约）：客人名下的心愿原话与本轮上菜记录。只读，空档给默认值。
import { readStove } from "../../domain/rules/kitchen/qizaoLedger.js";

export function serveLedgerView(state) {
  const s = readStove(state?.varTree);
  return { wishes: s.wishes, roundLog: s.roundLog };
}
