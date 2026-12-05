// COOK-1：给铁铺界面读「这里能定制哪几口锅」——UI 不直连 features/domain（ratchet 红线），经 store 层转一手。
import { gameStore } from "./gameStore.js";
import { COOKWARE_MATERIAL, cookwareCommissionOptions } from "../features/crafting/logic.js";

export { COOKWARE_MATERIAL };

export function cookwareCommissionsHere() {
  return cookwareCommissionOptions(gameStore.getState().room?.name);
}
