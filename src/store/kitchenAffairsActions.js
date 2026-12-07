// COOK-7/8 灶事簿动作的结果构造（纯函数，给定 state 即可测）：app 层处理器只管 applyResult 派发。
// 结算全部调用后端：settleCellarDown / settleCellarUp（酒窖）、compostSpoiled（沤肥）、cookMeal 入参（黑暗料理）。
import { settleCellarDown, settleCellarUp } from "../domain/rules/kitchen/cellarBrewing.js";
import { compostSpoiled } from "../domain/rules/economy/spoilage.js";
import { dayOfTime, freshnessOf } from "../domain/rules/economy/pouch.js";
import { DEFAULT_COOKWARE_ID, ownedCookware, canUseTechnique, TECHNIQUES, COOKWARE_BY_ID } from "../domain/rules/economy/cooking.js";
import { cookLedgerOf, knownTechniques } from "../domain/rules/economy/cookArt.js";

const nameOf = (it) => (typeof it === "object" ? it?.name : it);
const isSpoiled = (item, day) => Boolean(item && typeof item === "object" && freshnessOf(item, day).state === "馊了");

export function cellarResult(state, kind, payload = {}) {
  if (kind === "down") return settleCellarDown(state, { recipeId: payload.recipeId });
  if (kind === "up") return settleCellarUp(state, { tankId: payload.tankId });
  return null;
}

// 单件沤肥：不到场/没馊/下标无效时后端回 null，这里给一行拒绝事实，不写账。
export function compostResult(state, invIndex) {
  return compostSpoiled(state, invIndex) || { changes: {}, logs: [{ t: "sys", text: "  这件还馊不到沤肥的时候，或此地埋不得。" }] };
}

// 一键沤肥：从后往前逐件埋（下标不因前面出包而错位），堆肥账按件 +1；一件都埋不了时回拒绝事实。
export function compostAllResult(state) {
  const inv = Array.isArray(state?.inv) ? state.inv : [];
  const day = dayOfTime(state?.time);
  const indices = inv.map((it, i) => (isSpoiled(it, day) ? i : -1)).filter((i) => i >= 0).reverse();
  const results = indices.map((i) => compostSpoiled(state, i)).filter(Boolean);
  if (!results.length) return compostResult(state, -1);
  const drop = new Set(indices);
  return {
    changes: {
      inv: (prev) => (prev || []).filter((_, i) => !drop.has(i)),
      varTree: (prev) => results.reduce((vt, r) => r.changes.varTree(vt), prev),
    },
    logs: [{ t: "sys", text: `  沤肥：${indices.length} 件馊料（${[...indices].reverse().map((i) => nameOf(inv[i])).join("、")}）埋进菜畦。` }],
  };
}

// 馊料下锅炼黑暗料理：取已会且手头锅开得了火的第一门技法；无可用组合回 null（界面已置灰）。
export function darkCookPayload(state, invIndex) {
  const inv = Array.isArray(state?.inv) ? state.inv : [];
  const item = inv[invIndex];
  if (!isSpoiled(item, dayOfTime(state?.time))) return null;
  const pots = ownedCookware(inv);
  const pot = pots[0] || COOKWARE_BY_ID[DEFAULT_COOKWARE_ID];
  const techniqueId = knownTechniques(cookLedgerOf(state)).find((t) => TECHNIQUES[t] && canUseTechnique(t, pot));
  if (!techniqueId) return null;
  return { materials: [nameOf(item)], techniqueId, cookwareId: pot.id, freestyle: false, dish: { name: `${nameOf(item)}黑暗料理` } };
}
