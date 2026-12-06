// COOK-2：右栏食材袋读视图——UI 不直连 domain/rules（ratchet 红线），经 store 层转一手。
import { POUCH_ZONES, dayOfTime, pouchView } from "../domain/rules/economy/pouch.js";

export { POUCH_ZONES };

export function pouchViewFor(inv, time) {
  return pouchView(inv, dayOfTime(time));
}
