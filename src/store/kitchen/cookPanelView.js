// 做菜线门面·主厨面板（起灶统一 W2-1 · QZ-2.3 + QZ-2.4）：面板一帧、输入框备料、开火前的预裁。
// 只读不写；界面不直连 domain/rules（ratchet 红线），一律经这里转一手。评分、入库仍只走 cookDish。
import {
  COOKWARE, FLAVORS, RECIPES, STOVE_SLOT_COUNT, TECHNIQUES, TECHNIQUE_IDS,
  availableMaterials, canUseTechnique, fillRecipeSlots, isRecipeUnlocked, matchRecipe, missingStoveHint,
  ownedCookware, reconcileCookingSlots,
} from "../../domain/rules/economy/cooking.js";
import { cookLedgerOf, hasFireEye, judgeFlavor, knownFlavors, knownTechniques } from "../../domain/rules/economy/cookArt.js";
import { POUCH_ZONES, dayOfTime, freshnessOf, isSpoilingSoon, pouchZoneOf } from "../../domain/rules/economy/pouch.js";
import { consumeMaterials, cookDish, dishScoreInput } from "../../domain/rules/kitchen/cookDish.js";
import { parseCookIntent } from "../../domain/rules/kitchen/cookFire.js";
import { consumeBackpackThenPantry, pantryForState, pantryPreviewItems } from "../../domain/rules/kitchen/kitchenPantry.js";
import { suTangFullServiceGate } from "../../domain/rules/kitchen/suTangRules.js";
import { campCookDish, campCookwareOf, campSceneOf } from "../../domain/rules/kitchen/campCooking.js";
import { campPlaceLabel } from "../../domain/rules/kitchen/campCookingCopy.js";
import { dishStoreView } from "./dishView.js";
import { stoveSessionView } from "./stoveSessionView.js";
import { suTangLedgerView } from "./suTangView.js";
import { kitchenLocationOf, kitchenModeView } from "../kitchenView.js";

export const COOK_SLOT_COUNT = STOVE_SLOT_COUNT;
const Q_RANK = { 白: 1, 绿: 2, 蓝: 3, 紫: 4, 橙: 5, 红: 6 };
const nameOf = (it) => (typeof it === "object" ? it?.name : it) || "";

/** 空草稿：料槽全空、默认炖、锅与味型未选 */
export function emptyCookDraft() {
  return { slots: Array(COOK_SLOT_COUNT).fill(null), techniqueId: "炖", cookwareId: null, flavorId: null, intent: "" };
}

function countByName(list) {
  const counts = new Map();
  for (const it of list) {
    const n = nameOf(it);
    if (n) counts.set(n, (counts.get(n) || 0) + 1);
  }
  return counts;
}

function materialRows(inv, pantryItems, day) {
  const combined = pantryItems.length ? [...inv, ...pantryItems] : inv;
  const invCounts = countByName(inv);
  const pantryCounts = pantryItems.length ? countByName(pantryItems) : new Map();
  const items = new Map();
  for (const it of combined) {
    const n = nameOf(it);
    if (!n) continue;
    if (!items.has(n)) items.set(n, []);
    items.get(n).push(it);
  }
  return availableMaterials(combined).map(({ name, count }) => {
    const list = items.get(name) || [];
    const fresh = list.map((it) => freshnessOf(it, day));
    const quality = list.reduce((best, it) => {
      const q = (typeof it === "object" && it?.quality) || "白";
      return (Q_RANK[q] || 0) > (Q_RANK[best] || 0) ? q : best;
    }, "白");
    const spoiled = fresh.filter((f) => f.state === "馊了").length;
    const spoiling = fresh.filter((f) => f.state !== "馊了" && isSpoilingSoon(f)).length;
    return {
      name,
      count,
      invCount: invCounts.get(name) || 0,
      pantryCount: pantryCounts.get(name) || 0,
      quality,
      zone: pouchZoneOf(list[0] || name) || "其他",
      star: name.includes("★") || list.some((it) => it?.rare),
      freshness: spoiled ? "已馊" : spoiling ? "将坏" : fresh.some((f) => f.state === "新鲜") ? "新鲜" : "不坏",
    };
  });
}

// 野炊时只认背包里能架上篝火的锅，默认起灶时架上的那口（起灶统一 W4-1 野炊接线）
// 驻灶在自家/店灶时一并纳入库房中收着的炊具
function resolvePot(inv, cookwareId, camp = null, pantryItems = []) {
  if (camp) {
    const owned = campCookwareOf(inv);
    const pot = owned.find((c) => c.id === cookwareId) || owned.find((c) => c.id === camp.cookwareId) || owned[0] || null;
    if (pot) return { owned, pot };
  }
  const pool = pantryItems.length ? [...inv, ...pantryItems] : inv;
  const owned = ownedCookware(pool);
  return { owned, pot: owned.find((c) => c.id === cookwareId) || owned.find((c) => c.default) || owned[0] || COOKWARE[0] };
}

function verdictOf({ filled, techniqueId, known, usable, recipe, potHint }) {
  if (!filled.length) return { kind: "empty", text: "等你下料" };
  if (!known) return { kind: "blocked", text: `「${techniqueId}」这门技法还没练成` };
  if (!usable) return { kind: "blocked", text: potHint || "此锅开不了这门火" };
  if (recipe) return { kind: "recipe", text: `可烹 · ${recipe.name}` };
  return { kind: "free", text: "妙手偶得 · 灶神来起名" };
}

/**
 * 主厨面板一帧。draft 是界面草稿（料槽、技法、锅、味型）；返回面板要画的全部只读数据。
 */
export function cookPanelModel(state, draft = emptyCookDraft()) {
  const inv = Array.isArray(state?.inv) ? state.inv : [];
  const day = dayOfTime(state?.time);
  const camp = campSceneOf(state?.varTree);
  const pantry = camp ? null : pantryForState(state, day);
  const pantryItems = pantryPreviewItems(pantry, day);
  const ledger = cookLedgerOf(state || {});
  const knownTech = knownTechniques(ledger);
  const materials = materialRows(inv, pantryItems, day);
  const slots = reconcileCookingSlots(draft.slots || [], materials);
  while (slots.length < COOK_SLOT_COUNT) slots.push(null);
  const filled = slots.filter(Boolean);
  const inSlots = filled.reduce((m, n) => m.set(n, (m.get(n) || 0) + 1), new Map());
  const { owned, pot } = resolvePot(inv, draft.cookwareId, camp, pantryItems);
  const techniqueId = TECHNIQUES[draft.techniqueId] ? draft.techniqueId : "炖";
  const known = knownTech.includes(techniqueId);
  const usable = canUseTechnique(techniqueId, pot);
  const recipe = filled.length ? matchRecipe(filled, techniqueId, ledger.unlockedRecipes || []) : null;
  const flavorKnown = knownFlavors(ledger);
  const flavors = [
    { id: null, name: "随料", ready: true, missing: [], desc: "不点味型，照料下锅" },
    ...FLAVORS.filter((f) => flavorKnown.includes(f.id)).map((f) => {
      const missing = (f.requires || []).filter((r) => !filled.includes(r));
      return { id: f.id, name: f.name, ready: missing.length === 0, missing, desc: f.desc };
    }),
  ];
  const flavorId = flavors.some((f) => f.id === draft.flavorId && f.ready) ? draft.flavorId : null;
  const verdict = verdictOf({ filled, techniqueId, known, usable, recipe, potHint: missingStoveHint(techniqueId, pot, owned) });
  let preview = null;
  if (hasFireEye(state?.flags) && (verdict.kind === "recipe" || verdict.kind === "free")) {
    const used = pantry
      ? consumeBackpackThenPantry(inv, pantry.items, filled, day, { unshelve: pantry.kind === "home" })
      : consumeMaterials(inv, filled);
    if (used.ok) {
      const fid = judgeFlavor(flavorId, filled, ledger);
      preview = dishScoreInput(state, { ledger, techniqueId, cookware: pot, usedItems: used.usedItems, recipe, flavorId: fid }).effectiveTotal;
    }
  }
  const dishes = dishStoreView(state);
  const lastFilled = new Set(materials.map((m) => m.zone));
  const guests = kitchenModeView(state).guests.map((g) => g.name).filter(Boolean);
  return {
    slots,
    filled,
    recipes: RECIPES.filter((r) => isRecipeUnlocked(r, ledger.unlockedRecipes || [])).map((r) => {
      const { slots: recipeSlots, missing } = fillRecipeSlots(r, materials, COOK_SLOT_COUNT);
      const pots = owned.filter((c) => canUseTechnique(r.technique, c));
      const reason = !knownTech.includes(r.technique) ? `尚未学会${r.technique}`
        : !canUseTechnique(r.technique, pot) && !pots.length ? missingStoveHint(r.technique, pot, owned)
          : missing.length ? `缺：${missing.join("、")}` : null;
      return { name: r.name, techniqueId: r.technique, materials: r.materials, slots: recipeSlots, reason,
        cookwareId: canUseTechnique(r.technique, pot) ? pot.id : pots[0]?.id || null };
    }),
    pantryLabel: pantry?.label || null,
    materials: materials.map((m) => ({ ...m, left: m.count - (inSlots.get(m.name) || 0) })),
    zones: POUCH_ZONES.filter((z) => lastFilled.has(z)),
    techniques: TECHNIQUE_IDS.map((id) => ({
      id, known: knownTech.includes(id), usable: canUseTechnique(id, pot), desc: TECHNIQUES[id].desc || "",
    })),
    techniqueId,
    cookware: owned.map((c) => ({ id: c.id, name: c.name, quality: c.quality, desc: c.desc || "" })),
    cookwareId: pot?.id || null,
    flavors,
    flavorId,
    verdict,
    preview,
    canFire: verdict.kind === "recipe" || verdict.kind === "free",
    dishes: dishes.dishes,
    dishCapacity: dishes.capacity,
    guests,
    suTangPresent: suTangLedgerView(state).present,
    suTangFullService: suTangFullServiceGate(state).ok,
  };
}

/**
 * 输入框备料（QZ-2.4）：人在灶前时一句话里提到菜谱，或食材加做菜动词，就给出一份草稿；
 * 不像做菜的话返回 null。只出草稿，不动任何账。
 */
export function cookDraftFromIntent(state, text) {
  if (!stoveSessionView(state).atStove) return null;
  const inv = Array.isArray(state?.inv) ? state.inv : [];
  const day = dayOfTime(state?.time);
  const camp = campSceneOf(state?.varTree);
  const pantry = camp ? null : pantryForState(state, day);
  const pantryItems = pantryPreviewItems(pantry, day);
  const ledger = cookLedgerOf(state || {});
  const mats = availableMaterials(pantryItems.length ? [...inv, ...pantryItems] : inv);
  const known = knownTechniques(ledger);
  const recipes = RECIPES.filter((r) => isRecipeUnlocked(r, ledger.unlockedRecipes || []));
  const hit = parseCookIntent(text, { recipes, materials: mats.map((m) => m.name), techniques: TECHNIQUE_IDS });
  if (!hit) return null;
  const draft = { ...emptyCookDraft(), intent: String(text).trim() };
  if (hit.techniqueId && known.includes(hit.techniqueId)) draft.techniqueId = hit.techniqueId;
  if (hit.recipeName) {
    const recipe = recipes.find((r) => r.name === hit.recipeName);
    draft.techniqueId = recipe.technique;
    const { slots, missing } = fillRecipeSlots(recipe, mats, COOK_SLOT_COUNT);
    draft.slots = slots;
    return { draft, warn: missing.length ? `做「${recipe.name}」还缺：${missing.join("、")}。` : "" };
  }
  draft.slots = reconcileCookingSlots(hit.materials.slice(0, COOK_SLOT_COUNT), mats);
  while (draft.slots.length < COOK_SLOT_COUNT) draft.slots.push(null);
  return { draft, warn: "" };
}

/**
 * 开火预裁：把草稿翻成 cookDish 的入参并试做一遍（纯函数，不落账）。
 * 通过返回 { ok, args, recipeName, place, synergy, base, suTang, diners }；不通过返回 { ok:false, refuse }。
 */
// practiceKeys（PR C3）：厨艺前哨判出功法后重算预裁，外功评分与仙品判定随之对齐
export function cookFirePlan(state, draft = emptyCookDraft(), { practiceKeys = null } = {}) {
  const model = cookPanelModel(state, draft);
  if (!model.filled.length) return { ok: false, refuse: "灶膛烧得正旺，锅里还空着，先下料。" };
  if (!model.canFire) return { ok: false, refuse: `${model.verdict.text}。` };
  const inv = Array.isArray(state?.inv) ? state.inv : [];
  const day = dayOfTime(state?.time);
  const camp = campSceneOf(state?.varTree);
  const pantry = camp ? null : pantryForState(state, day);
  const pantryItems = pantryPreviewItems(pantry, day);
  const { pot } = resolvePot(inv, model.cookwareId, camp, pantryItems);
  const loc = kitchenLocationOf(state);
  const session = stoveSessionView(state);
  const district = camp ? camp.district || null : loc.district || state?.room?.name || null;
  const inner = camp ? camp.innerRoom || null : loc.innerRoom || state?.innerRoomName || null;
  const args = {
    materials: [...model.filled], techniqueId: model.techniqueId, cookware: pot, flavorId: model.flavorId,
    district, inner, use: "store", by: "玩家", ...(camp ? { cookwareId: pot?.id } : {}),
    ...(practiceKeys ? { practiceKeys } : {}),
  };
  // 野炊开火走 campCookDish：只认能野炊的锅、不记据点流水、野炊加分落在底分上
  // 正式灶台试裁带入当前库房，plan.args 不固化快照，结算时按最新库房重裁
  const trial = camp ? campCookDish(state, args) : cookDish(state, pantry ? { ...args, pantry } : args);
  if (trial.refuse) return { ok: false, refuse: trial.refuse };
  const recipeName = model.verdict.kind === "recipe" ? trial.dish.name : null;
  const pool = [...inv, ...pantryItems];
  const freshOf = (name) => {
    const idx = pool.findIndex((x) => nameOf(x) === name);
    const it = idx >= 0 ? pool.splice(idx, 1)[0] : null;
    const f = it ? freshnessOf(it, day) : null;
    return f && f.state !== "不坏" && f.state !== "新鲜" ? `${name}（${f.state}）` : name;
  };
  const flavor = model.flavors.find((f) => f.id === model.flavorId);
  return {
    ok: true,
    args,
    recipeName,
    camp: Boolean(camp),
    place: [district, session.venueId].filter(Boolean).join("|"),
    placeLabel: camp ? campPlaceLabel(district, inner) : [district, inner].filter(Boolean).join("·"),
    synergy: trial.score?.parts?.synergy ?? 0,
    base: camp ? trial.dish.base : trial.effectiveTotal,
    materialsLabel: model.filled.map(freshOf).join("、"),
    potName: pot?.name || "",
    flavorName: flavor && flavor.id ? flavor.name : "",
    suTang: model.suTangPresent,
    diners: model.guests,
    recipeNames: recipeName ? "" : RECIPES.filter((r) => r.technique === model.techniqueId).slice(0, 12).map((r) => r.name).join("、"),
  };
}
