// 营业线门面（起灶统一·契约）：人在不在灶前、营业状态、本轮在座的是谁。只读，空档给默认值。
import { readStove, SERVICE, ROUND_GUESTS } from "../../domain/rules/kitchen/qizaoLedger.js";

export function stoveSessionView(state) {
  const s = readStove(state?.varTree);
  return {
    atStove: s.atStove,
    service: s.service,
    open: s.service === SERVICE.OPEN,
    venueId: s.venueId,
    scene: s.scene,
    queue: s.queue,
    served: s.served,
    roundSize: ROUND_GUESTS,
    current: s.queue[s.served] || null,
  };
}
