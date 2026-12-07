// COOK-7/8 灶事簿动作的结果构造（纯函数，给定 state 即可测）：app 层处理器只管 applyResult 派发。
// 结算全部调用后端：settleCellarDown / settleCellarUp（酒窖）、compostSpoiled（沤肥）、cookMeal 入参（黑暗料理）。
import { settleCellarDown, settleCellarUp } from "../domain/rules/kitchen/cellarBrewing.js";
import { compostSpoiled } from "../domain/rules/economy/spoilage.js";
import { dayOfTime, freshnessOf } from "../domain/rules/economy/pouch.js";
import { DEFAULT_COOKWARE_ID, ownedCookware, canUseTechnique, TECHNIQUES, COOKWARE_BY_ID } from "../domain/rules/economy/cooking.js";
import { cookLedgerOf, knownTechniques } from "../domain/rules/economy/cookArt.js";

const nameOf = (it) => (typeof it === "object" ? it?.name : it);
const isSpoiled = (item, day) => Boolean(item && typeof item === "object" && freshnessOf(item, day).state === "馊了");

// ── 背包件的稳定身份（PR #915 Review 修）：点击时记「哪一件」而不是裸下标——回合进行中连点排队执行时，
// 前一条出包会让后面的件左移，裸下标就会删到别的料。身份 = id（若有）/名/获取日/品质/新鲜度态。
const itemSig = (item, day) => (item && typeof item === "object"
  ? JSON.stringify([item.id ?? null, item.name ?? null, item.bornDay ?? null, item.quality ?? null, freshnessOf(item, day).state])
  : null);
export function itemRefOf(inv, index, day) {
  const sig = itemSig(inv?.[index], day);
  return sig ? { index, sig } : null;
}
// 执行时对照实时背包解析：原槽仍是这件（同身份）就用原槽；挪了位且全包恰好一件同身份就用那件；
// 找不到（已出包/已变质）或挪位后有多件可疑同身份一律返回 -1——拒绝执行，绝不删顶到原下标的别的料。
export function resolveItemRef(inv, ref, day) {
  if (!ref || typeof ref.sig !== "string") return -1;
  const list = Array.isArray(inv) ? inv : [];
  if (itemSig(list[ref.index], day) === ref.sig) return ref.index;
  const hits = list.map((it, i) => (itemSig(it, day) === ref.sig ? i : -1)).filter((i) => i >= 0);
  return hits.length === 1 ? hits[0] : -1;
}
const STALE = { changes: {}, logs: [{ t: "sys", text: "  点的那件料已经不在原处（出包、挪位或变了质），这一下没有执行。" }] };

export function cellarResult(state, kind, payload = {}) {
  if (kind === "down") return settleCellarDown(state, { recipeId: payload.recipeId });
  if (kind === "up") return settleCellarUp(state, { tankId: payload.tankId });
  return null;
}

// 单件沤肥（按身份解析到实时下标）：认不出那件即拒绝；不到场/没馊时后端回 null，给一行拒绝事实，不写账。
export function compostResult(state, ref) {
  const idx = resolveItemRef(state?.inv, ref, dayOfTime(state?.time));
  if (idx < 0) return STALE;
  return compostSpoiled(state, idx) || { changes: {}, logs: [{ t: "sys", text: "  这件还馊不到沤肥的时候，或此地埋不得。" }] };
}

// 一键沤肥：从后往前逐件埋（下标不因前面出包而错位），堆肥账按件 +1；一件都埋不了时回拒绝事实。
export function compostAllResult(state) {
  const inv = Array.isArray(state?.inv) ? state.inv : [];
  const day = dayOfTime(state?.time);
  const indices = inv.map((it, i) => (isSpoiled(it, day) ? i : -1)).filter((i) => i >= 0).reverse();
  const results = indices.map((i) => compostSpoiled(state, i)).filter(Boolean);
  if (!results.length) return { changes: {}, logs: [{ t: "sys", text: "  袋里没有沤得了的馊料，或此地埋不得。" }] };
  const drop = new Set(indices);
  return {
    changes: {
      inv: (prev) => (prev || []).filter((_, i) => !drop.has(i)),
      varTree: (prev) => results.reduce((vt, r) => r.changes.varTree(vt), prev),
    },
    logs: [{ t: "sys", text: `  沤肥：${indices.length} 件馊料（${[...indices].reverse().map((i) => nameOf(inv[i])).join("、")}）埋进菜畦。` }],
  };
}

// 馊料下锅炼黑暗料理：按身份解析到实时下标，并把这一槽作为 invIndices 精准交给 cookMeal——
// 同名新鲜料排在馊料前面时也只取这件馊料（PR #915 Review 修）。取已会且锅开得了火的第一门技法；
// 认不出那件或无可用组合回 null。
export function darkCookPayload(state, ref) {
  const inv = Array.isArray(state?.inv) ? state.inv : [];
  const day = dayOfTime(state?.time);
  const invIndex = resolveItemRef(inv, ref, day);
  const item = inv[invIndex];
  if (invIndex < 0 || !isSpoiled(item, day)) return null;
  const pots = ownedCookware(inv);
  const pot = pots[0] || COOKWARE_BY_ID[DEFAULT_COOKWARE_ID];
  const techniqueId = knownTechniques(cookLedgerOf(state)).find((t) => TECHNIQUES[t] && canUseTechnique(t, pot));
  if (!techniqueId) return null;
  return { materials: [nameOf(item)], invIndices: [invIndex], techniqueId, cookwareId: pot.id, freestyle: false, dish: { name: `${nameOf(item)}黑暗料理` } };
}
