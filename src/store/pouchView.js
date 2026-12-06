// COOK-2：右栏食材袋读视图——UI 不直连 domain/rules（ratchet 红线），经 store 层转一手。
import { POUCH_ZONES, dayOfTime, pouchView } from "../domain/rules/economy/pouch.js";
import { shelveItem, unshelveItem } from "../domain/rules/economy/cookArt.js";
import { gameStore } from "./gameStore.js";

export { POUCH_ZONES };

export function pouchViewFor(inv, time) {
  return pouchView(inv, dayOfTime(time));
}

// COOK-3 溪边小屋储物架：料放进库房坏得慢三倍（上架记日，取下折算）
export function shelveForChest(item) {
  return shelveItem(item, dayOfTime(gameStore.getState().time));
}

export function unshelveFromChest(item) {
  return unshelveItem(item, dayOfTime(gameStore.getState().time));
}
