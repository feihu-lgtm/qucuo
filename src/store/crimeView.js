// BATTLE-1/2：给 UI 读市井恶行现场——UI 不直连 domain/rules（ratchet 红线），经 store 层转一手。
import { gameStore } from "./gameStore.js";
import { activeCrimeOf, aftermathScene, CRIME_CHOICES, crimeScene, parleyTerms } from "../domain/rules/livingWorld/streetCrime.js";

export { CRIME_CHOICES };

export function activeCrimeFor(npcName) {
  return activeCrimeOf(gameStore.getState(), npcName);
}

// 输入框上方四路抉择条用：只取渲染要的几个字段，未成年受害者禁用助纣为虐，说和不成过一回不再给交涉。
export function selectCrimeChoice(state) {
  const scene = crimeScene(state);
  if (!scene) return null;
  const terms = parleyTerms(state, scene.active);
  return {
    id: scene.active.id, label: scene.label, perp: scene.active.perp, victim: scene.active.victim, canAbet: scene.canAbet,
    canParley: scene.canParley, parleyFailed: scene.parleyFailed,
    borrow: (scene.borrow || []).map((c) => ({ name: c.name, tenths: Math.max(1, Math.round(c.odds * 10)), status: c.status, temper: c.temper, tone: oddsTone(c.odds) })),
    parleyTone: oddsTone(parleyTerms(state, scene.active).odds), parleyTenths: terms.oddsTenths, parleyPrice: terms.price, parleyAffordable: terms.affordable,
  };
}

// 成算的色调（全局同一口径）：七成以上泥金流光，四到七成暖黄，以下不着色
export function oddsTone(odds) {
  const p = Number(odds) || 0;
  return p >= 0.7 ? "gold" : p >= 0.4 ? "warm" : "plain";
}

export function selectCrimeChoiceKey(state) {
  const view = selectCrimeChoice(state);
  return view ? JSON.stringify(view) : "";
}

// 借刀事后：谢不谢的表态条
export function selectAftermathKey(state) {
  const a = aftermathScene(state);
  return a ? JSON.stringify({ helper: a.helper, win: a.win, temper: a.temperLabel, price: a.price, affordable: a.affordable, crimeId: a.crimeId }) : "";
}
