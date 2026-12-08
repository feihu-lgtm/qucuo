// COOK-3：灶房界面读灶艺——会哪些技法与味型、练功树还差几次、集了几口锅、识火眼力预估分。
// UI 不直连 domain/rules（ratchet 红线），经 store 层转一手。
import { gameStore } from "./gameStore.js";
import {
  COOKWARE_MILESTONES, cookLedgerOf, cookScore, cookwareCollected, hasFireEye, judgeFlavor,
  knownFlavors, knownTechniques, nextUnlocks, scoreTier,
} from "../domain/rules/economy/cookArt.js";
import { COOKWARE, FLAVORS, RECIPES, TECHNIQUE_IDS, isRecipeUnlocked, matchRecipe } from "../domain/rules/economy/cooking.js";
import { dayOfTime } from "../domain/rules/economy/pouch.js";
import { patinaEffectOf } from "../domain/rules/economy/cookAlchemy.js";
import { tomeCookSynergyBonus } from "../domain/rules/lore/tomeArts.js";
import { terroirSynergyBonus } from "../domain/rules/economy/terroirResonance.js";
import { tomeUnityScoreFloor } from "../domain/rules/lore/tomeUnity.js";

export { FLAVORS };

export function cookPanelView({ materials = [], techniqueId, cookware, flavorId } = {}) {
  const state = gameStore.getState();
  const ledger = cookLedgerOf(state);
  const flags = state.flags || [];
  const day = dayOfTime(state.time);
  const fireEye = hasFireEye(flags);
  let preview = null;
  if (fireEye && materials.length && techniqueId) {
    const items = materials.map((name) => (state.inv || []).find((it) => (typeof it === "object" ? it?.name : it) === name) || name);
    const recipe = matchRecipe(materials, techniqueId, ledger.unlockedRecipes);
    const fid = judgeFlavor(flavorId, materials, ledger);
    // 预览分须等于实结分（venue.js cookScoreBasis 同口径）：synergyBonus 三段链 包浆+奇书+风物共鸣
    const patina = patinaEffectOf(ledger, cookware?.name);
    const synergyBonus = (patina?.synergyBonus || 0) + tomeCookSynergyBonus(state) + terroirSynergyBonus(state.varTree, items);
    const score = cookScore({ special: state.char?.special, ledger, techniqueId, cookware, items, recipe, flavorId: fid, day, synergyBonus });
    // 预览与实结同取 LORE-1c 合一地板后的总分（venue.js effectiveTotal 口径）——预览≠实结不再犯
    const unityFloor = tomeUnityScoreFloor(state, items);
    const effectiveTotal = unityFloor && score.total < unityFloor ? unityFloor : score.total;
    preview = { total: effectiveTotal, tier: scoreTier(effectiveTotal).label };
  }
  return {
    knownTechs: knownTechniques(ledger),
    knownFlavors: knownFlavors(ledger),
    next: nextUnlocks(ledger),
    collected: cookwareCollected(flags),
    totals: { cookware: COOKWARE.length, techniques: TECHNIQUE_IDS.length, flavors: FLAVORS.length },
    milestones: COOKWARE_MILESTONES.map((m) => ({ ...m, reached: flags.includes(m.flag) })),
    fireEye,
    preview,
    unlockedRecipes: ledger.unlockedRecipes || [],
    learnedExclusiveRecipes: RECIPES.filter((r) => r.requiresUnlock && isRecipeUnlocked(r, ledger.unlockedRecipes)),
    totalExclusiveRecipes: RECIPES.filter((r) => r.requiresUnlock).length,
  };
}
