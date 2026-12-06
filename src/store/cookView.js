// COOK-3：灶房界面读灶艺——会哪些技法与味型、练功树还差几次、集了几口锅、识火眼力预估分。
// UI 不直连 domain/rules（ratchet 红线），经 store 层转一手。
import { gameStore } from "./gameStore.js";
import {
  COOKWARE_MILESTONES, cookLedgerOf, cookScore, cookwareCollected, hasFireEye, judgeFlavor,
  knownFlavors, knownTechniques, nextUnlocks, scoreTier,
} from "../domain/rules/economy/cookArt.js";
import { COOKWARE, FLAVORS, TECHNIQUE_IDS, matchRecipe } from "../domain/rules/economy/cooking.js";
import { dayOfTime } from "../domain/rules/economy/pouch.js";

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
    const recipe = matchRecipe(materials, techniqueId);
    const fid = judgeFlavor(flavorId, materials, ledger);
    const score = cookScore({ special: state.char?.special, ledger, techniqueId, cookware, items, recipe, flavorId: fid, day });
    preview = { total: score.total, tier: scoreTier(score.total).label };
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
  };
}
