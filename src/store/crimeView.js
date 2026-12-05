// BATTLE-1/2：给 UI 读市井恶行现场——UI 不直连 domain/rules（ratchet 红线），经 store 层转一手。
import { gameStore } from "./gameStore.js";
import { activeCrimeOf, CRIME_CHOICES, crimeScene } from "../domain/rules/livingWorld/streetCrime.js";

export { CRIME_CHOICES };

export function activeCrimeFor(npcName) {
  return activeCrimeOf(gameStore.getState(), npcName);
}

// 输入框上方三路抉择条用：只取渲染要的几个字段，未成年受害者禁用助纣为虐。
export function selectCrimeChoice(state) {
  const scene = crimeScene(state);
  if (!scene) return null;
  return { id: scene.active.id, label: scene.label, perp: scene.active.perp, victim: scene.active.victim, canAbet: scene.canAbet };
}

export function selectCrimeChoiceKey(state) {
  const view = selectCrimeChoice(state);
  return view ? JSON.stringify(view) : "";
}
