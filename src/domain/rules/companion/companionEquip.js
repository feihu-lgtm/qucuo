// 队友装备三槽自由拆装（纯函数）：兵器 weapon / 护甲 armor / 饰品 accessory，与主角同口径。
// 正本存 companionState[key].data.equipment = { weapon, armor, accessory }（空槽为 null）。
// 守恒铁律：一件东西任一时刻只在一处——主角背包或某位队友的某个槽；装配从背包取走，换下的旧件、
// 拆下的件都回背包（equipped:false、带唯一 id），零复制、零丢失。
// 老档兼容：队友初始数据 data.carriedItems 里 slot === "equipment" 的自带装备视作已装在对应槽，
// 首次对该槽装/卸时迁出 carriedItems（不留副本）；uniqueArtifact 独一份神兵不会在背包里出现第二件。
import { CATALOG_INDEX, catalogBuyPrice } from "../../data/items/catalog.js";
import { ITEM_CATEGORY, statsForQuality } from "../economy/equipment.js";
import { questPropNeededByProgress } from "../quests/legworkGate.js";
import { companionMeta } from "./companion.js";

export const EQUIP_SLOTS = Object.freeze([ITEM_CATEGORY.WEAPON, ITEM_CATEGORY.ARMOR, ITEM_CATEGORY.ACCESSORY]);
export const EQUIP_SLOT_LABEL = Object.freeze({ weapon: "兵器", armor: "护甲", accessory: "饰品" });

const isObj = (v) => v && typeof v === "object";
const isInitialGear = (i) => isObj(i) && (i.slot == null || i.slot === "equipment") && i.equipped !== false && EQUIP_SLOTS.includes(i.category);
const enrichGear = (i) => {
  const cat = i.noCatalog ? undefined : CATALOG_INDEX[i.name];
  const merged = { ...(cat || {}), ...i };
  if (merged.category && merged.quality) {
    const base = statsForQuality(merged.category, merged.quality);
    if (base.atk != null && merged.atk == null) merged.atk = Math.round(base.atk * (merged.atkMul ?? 1));
    if (base.def != null && merged.def == null) merged.def = Math.round(base.def * (merged.defMul ?? 1));
    if (base.durability != null && merged.durability == null) merged.durability = base.durability;
  }
  if (cat) {
    if (merged.named == null) merged.named = true;
    if (merged.buyPrice == null) merged.buyPrice = catalogBuyPrice(cat);
    if (merged.sellPrice == null) merged.sellPrice = cat.sellPrice ?? Math.max(1, Math.round(merged.buyPrice / 2));
  }
  return merged;
};
const legacyGearOf = (data) => {
  const fromCarried = (Array.isArray(data?.carriedItems) ? data.carriedItems : [])
    .filter(isInitialGear)
    .map((i) => ({ ...enrichGear(i), _legacyFrom: "carriedItems" }));
  const fromCarry = (Array.isArray(data?.carry) ? data.carry : [])
    .filter(isInitialGear)
    .map((i) => ({ ...enrichGear(i), _legacyFrom: "carry" }));
  return [...fromCarried, ...fromCarry];
};

// 规范化后的三槽（正本优先，空槽回落老档自带装备）——UI 展示与战斗装配共用这一份
export function companionEquipmentOf(data) {
  const eq = isObj(data?.equipment) ? data.equipment : {};
  const legacy = legacyGearOf(data);
  const out = {};
  for (const slot of EQUIP_SLOTS) {
    out[slot] = isObj(eq[slot]) ? enrichGear(eq[slot]) : (legacy.find((i) => i.category === slot) || null);
  }
  return out;
}

// 战斗装配用：已装的件（标 equipped:true，computeEquippedStats/effectiveSpecial 直接吃）
export function companionEquippedItems(data) {
  return Object.values(companionEquipmentOf(data)).filter(Boolean).map((i) => ({ ...i, equipped: true }));
}

function gate(state, key) {
  const c = state?.companionState?.[key];
  const name = companionMeta(state?.companionState, key)?.label || key;
  if (!c?.unlocked || !c?.data) return { reason: `${name}还没入队，没法换装。` };
  const st = c.stationed;
  if (st && st.district !== state?.room?.name) {
    return { reason: `${name}留守在${st.roomName || st.district}，人不在身边，先去接回来再换装。` };
  }
  return { c, name };
}

const refuse = (text) => ({ logs: [{ t: "err", text: `  ${text}` }] });
const backToBag = (item, key, slot, time, usedIds = new Set()) => {
  const { slot: _slot, _legacyFrom: _lf, ...rest } = item;
  let id = item.id;
  if (!id || usedIds.has(id)) {
    const base = `cmp_${key}_${slot}_${item.name || "gear"}_${Math.floor(Number(time) || 0)}`;
    id = base;
    let seq = 1;
    while (usedIds.has(id)) id = `${base}_${seq++}`;
  }
  usedIds.add(id);
  return { ...rest, equipped: false, id };
};

function removeOneItem(list, target) {
  if (!target) return list;
  const idx = target.id
    ? list.findIndex((i) => isInitialGear(i) && i.id === target.id)
    : list.findIndex((i) => isInitialGear(i) && i.name === target.name && i.category === target.category);
  return idx >= 0 ? list.filter((_, i) => i !== idx) : list;
}

// 把规范化后的三槽写回正本，并把动过的槽对应的老档自带装备迁出 carriedItems / carry（按来源数组与单件精准移除，不留副本、不误删 slot:"bag" 赠礼或同槽备用物）
function writeBack(prevEntry, nextEquip, removedLegacyItems = []) {
  const data = prevEntry?.data || {};
  let carried = Array.isArray(data.carriedItems) ? data.carriedItems : [];
  let carry = Array.isArray(data.carry) ? data.carry : [];
  for (const target of removedLegacyItems) {
    if (!target) continue;
    if (target._legacyFrom === "carry") {
      const beforeLen = carry.length;
      if (Array.isArray(data.carry)) carry = removeOneItem(carry, target);
      if (carry.length === beforeLen) carried = removeOneItem(carried, target);
    } else {
      const beforeLen = carried.length;
      carried = removeOneItem(carried, target);
      if (carried.length === beforeLen && Array.isArray(data.carry)) {
        carry = removeOneItem(carry, target);
      }
    }
  }
  return {
    ...prevEntry,
    data: {
      ...data,
      equipment: { ...nextEquip },
      carriedItems: carried,
      ...(Array.isArray(data.carry) ? { carry } : {}),
    },
  };
}

/** 从主角背包取一件装到队友对应槽；槽里原有的件退回背包。 */
export function equipCompanionItem(state, key, invItemId) {
  const g = gate(state, key);
  if (g.reason) return refuse(g.reason);
  const inv = Array.isArray(state?.inv) ? state.inv : [];
  const item = inv.find((i) => isObj(i) && i.id === invItemId);
  if (!item) return refuse("包里没有这件东西。");
  const slot = item.category;
  if (!EQUIP_SLOTS.includes(slot)) return refuse(`「${item.name}」不是兵器、护甲或饰品，${g.name}用不上。`);
  if (item.equipped) return refuse(`「${item.name}」正穿在你自己身上，先卸下来再交给${g.name}。`);
  if (questPropNeededByProgress(state?.questProgress, item.name)) return refuse(`「${item.name}」是眼下任务要用的东西，不能交出去。`);
  const current = companionEquipmentOf(g.c.data);
  const old = current[slot];
  const usedIds = new Set(inv.filter((i) => isObj(i) && i.id).map((i) => i.id));
  const back = old ? backToBag(old, key, slot, state?.time, usedIds) : null;
  const prevEq = isObj(g.c.data?.equipment) ? g.c.data.equipment : {};
  const nextEquip = Object.fromEntries(EQUIP_SLOTS.map((s) => [s, isObj(prevEq[s]) ? prevEq[s] : null]));
  nextEquip[slot] = { ...item, equipped: true };
  const removedLegacy = old && (old._legacyFrom || !isObj(prevEq[slot])) ? [old] : [];
  return {
    changes: {
      inv: (prev) => {
        const list = prev || [];
        const targetIdx = list.findIndex((i) => isObj(i) && i.id === item.id);
        const rest = targetIdx >= 0 ? list.filter((_, idx) => idx !== targetIdx) : list;
        return [...rest, ...(back ? [back] : [])];
      },
      companionState: (prev) => ({ ...prev, [key]: writeBack(prev?.[key], nextEquip, removedLegacy) }),
    },
    logs: [{ t: "sys", text: `  ${g.name}换上${EQUIP_SLOT_LABEL[slot]}「${item.name}」${back ? `，换下的「${back.name}」收回你的包袱` : ""}。` }],
  };
}

/** 卸下队友某一槽（或全部槽）放回主角背包。 */
export function unequipCompanionItem(state, key, slot) {
  return unequipSlots(state, key, [slot]);
}

export function unequipAllCompanionItems(state, key) {
  return unequipSlots(state, key, EQUIP_SLOTS);
}

function unequipSlots(state, key, slots) {
  const g = gate(state, key);
  if (g.reason) return refuse(g.reason);
  const current = companionEquipmentOf(g.c.data);
  const taken = slots.filter((s) => EQUIP_SLOTS.includes(s) && current[s]);
  if (!taken.length) return refuse(`${g.name}${slots.length === 1 ? `的${EQUIP_SLOT_LABEL[slots[0]] || "这一"}槽` : "身上"}没有可卸的装备。`);
  const inv = Array.isArray(state?.inv) ? state.inv : [];
  const dupUnique = taken.map((s) => current[s]).find((i) => i.uniqueArtifact && inv.some((x) => isObj(x) && x.name === i.name));
  if (dupUnique) return refuse(`「${dupUnique.name}」是独一份的东西，你包里已经有一件同名的了，账对不上，先别卸。`);
  const usedIds = new Set(inv.filter((i) => isObj(i) && i.id).map((i) => i.id));
  const backs = taken.map((s) => backToBag(current[s], key, s, state?.time, usedIds));
  const prevEq = isObj(g.c.data?.equipment) ? g.c.data.equipment : {};
  const nextEquip = Object.fromEntries(EQUIP_SLOTS.map((s) => [s, isObj(prevEq[s]) ? prevEq[s] : null]));
  for (const s of taken) nextEquip[s] = null;
  const removedLegacy = taken.filter((s) => current[s]?._legacyFrom || !isObj(prevEq[s])).map((s) => current[s]);
  return {
    changes: {
      inv: (prev) => [...(prev || []), ...backs],
      companionState: (prev) => ({ ...prev, [key]: writeBack(prev?.[key], nextEquip, removedLegacy) }),
    },
    logs: [{ t: "sys", text: `  ${g.name}卸下${backs.map((b) => `「${b.name}」`).join("、")}，收回你的包袱。` }],
  };
}

/** 统一入口（处理钩子用）：{ action: "equip"|"unequip"|"unequipAll", key, itemId?, slot? } */
export function companionEquipAction(state, { action, key, itemId, slot } = {}) {
  if (action === "equip") return equipCompanionItem(state, key, itemId);
  if (action === "unequip") return unequipCompanionItem(state, key, slot);
  if (action === "unequipAll") return unequipAllCompanionItems(state, key);
  return refuse("不认识的换装动作。");
}
