// BATTLE-1/2：给 UI 读市井恶行——UI 不直连 domain/rules（ratchet 红线），经 store 层转一手。
import { gameStore } from "./gameStore.js";
import { activeCrimeHere, activeCrimeOf, crimeChoices } from "../domain/rules/livingWorld/streetCrime.js";

export function activeCrimeFor(npcName) {
  return activeCrimeOf(gameStore.getState(), npcName);
}

// 眼前这一桩与它的三条路（没有就 null）。给选择条用。
export function crimeHereView(state = gameStore.getState()) {
  const active = activeCrimeHere(state);
  return active ? { active, choices: crimeChoices(active) } : null;
}
