// COOK-7/8 灶事簿动作的结果构造（纯函数，给定 state 即可测）：app 层处理器只管 applyResult 派发。
// 结算全部调用后端：settleCellarDown / settleCellarUp（酒窖）、compostSpoiled（沤肥）、cookMeal 入参（黑暗料理）。
import { withPractice } from "../domain/rules/combat/lifePractice.js";
import { settleCellarDown, settleCellarUp } from "../domain/rules/kitchen/cellarBrewing.js";
import { compostSpoiled } from "../domain/rules/economy/spoilage.js";
import { dayOfTime, freshnessOf } from "../domain/rules/economy/pouch.js";
import { DEFAULT_COOKWARE_ID, ownedCookware, canUseTechnique, TECHNIQUES, COOKWARE_BY_ID } from "../domain/rules/economy/cooking.js";
import { cookLedgerOf, knownTechniques } from "../domain/rules/economy/cookArt.js";
import { aggregateCulinaryArtCookMods } from "../domain/rules/kitchen/culinaryManuals.js";

const nameOf = (it) => (typeof it === "object" ? it?.name : it);
// extraDays：COOK-12 厨艺功法的保鲜延长——与 compostSpoiled 同一腐败判定，受保护的料不会被一键沤肥带走
const isSpoiled = (item, day, extraDays = 0) => Boolean(item && typeof item === "object" && freshnessOf(item, day, extraDays).state === "馊了");

// ── 背包件的稳定身份（PR #915 Review 修）：点击时记「哪一件」而不是裸下标——回合进行中连点排队执行时，
// 前一条出包会让后面的件左移，裸下标就会删到别的料。
// 落账（gameStore createSetter / commitRound / applyResult）只换背包数组、不克隆未改动的件，
// 所以点击时捕获的件对象引用在执行时仍可用 indexOf 精准找回；签名（id/名/获取日/品质/新鲜度态）用来复核没变质。
const itemSig = (item, day) => (item && typeof item === "object"
  ? JSON.stringify([item.id ?? null, item.name ?? null, item.bornDay ?? null, item.quality ?? null, freshnessOf(item, day).state])
  : null);
export function itemRefOf(inv, index, day) {
  const item = inv?.[index];
  const sig = itemSig(item, day);
  return sig ? { index, sig, item } : null;
}
// 执行时对照实时背包解析：
// - 有对象引用：只认这件对象本身（indexOf），且新鲜度签名须与点击时一致；对象已不在包里（先排队的那条已处理、
//   或被换走）即返回 -1 拒绝——绝不回退去删顶进原下标的同签名料（同日同名同品质的孪生馊料也分得清）。
// - 无对象引用（纯序列化兼容路径）：全包恰好一件同签名才认，否则 -1。
export function resolveItemRef(inv, ref, day) {
  if (!ref || typeof ref.sig !== "string") return -1;
  const list = Array.isArray(inv) ? inv : [];
  if (ref.item && typeof ref.item === "object") {
    const at = list.indexOf(ref.item);
    return at >= 0 && itemSig(list[at], day) === ref.sig ? at : -1;
  }
  const hits = list.map((it, i) => (itemSig(it, day) === ref.sig ? i : -1)).filter((i) => i >= 0);
  return hits.length === 1 ? hits[0] : -1;
}
const STALE = { changes: {}, logs: [{ t: "sys", text: "  点的那件料已经不在原处（出包、挪位或变了质），这一下没有执行。" }] };

export function cellarResult(state, kind, payload = {}) {
  // PR D1：下坛、起坛各练内功 +0.5、毒术药理 +0.5；起出来酸败了不涨
  if (kind === "down") return withPractice(settleCellarDown(state, { recipeId: payload.recipeId }), state, "酒窖");
  if (kind === "up") {
    const res = settleCellarUp(state, { tankId: payload.tankId });
    return res?.spoiled ? res : withPractice(res, state, "酒窖");
  }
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
  const extra = aggregateCulinaryArtCookMods(state?.varTree).freshDays || 0;
  const candidates = inv.map((it, i) => (isSpoiled(it, day, extra) ? i : -1)).filter((i) => i >= 0).reverse();
  // 只删后端真正认作馊料、真正埋下去的那几件（逐件 compostSpoiled 判定，与单件沤肥同口径）
  const buried = candidates.map((i) => ({ i, r: compostSpoiled(state, i) })).filter((x) => x.r);
  const results = buried.map((x) => x.r);
  const indices = buried.map((x) => x.i);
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
