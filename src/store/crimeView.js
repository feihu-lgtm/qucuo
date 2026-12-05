// BATTLE-1：给 UI 读「此人此刻是否正在行凶」——UI 不直连 domain/rules（ratchet 红线），经 store 层转一手。
import { gameStore } from "./gameStore.js";
import { activeCrimeOf } from "../domain/rules/livingWorld/streetCrime.js";

export function activeCrimeFor(npcName) {
  return activeCrimeOf(gameStore.getState(), npcName);
}
