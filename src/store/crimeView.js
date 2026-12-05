// BATTLE-1 修正版：UI 不直连 domain/rules（ratchet 红线），经 store 层转一手读取眼前恶行与选项。
import { gameStore } from "./gameStore.js";
import { activeCrimeInRoom, activeCrimeOf, CRIME_CHOICES } from "../domain/rules/livingWorld/streetCrime.js";

export { CRIME_CHOICES };

export function activeCrimeFor(npcName) {
  return activeCrimeOf(gameStore.getState(), npcName);
}

export function activeCrimeNow() {
  return activeCrimeInRoom(gameStore.getState());
}
