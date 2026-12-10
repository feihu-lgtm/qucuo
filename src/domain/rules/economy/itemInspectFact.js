// 物品确定性档案格式化：查看任何物品时，先输出系统裁决的确定字段
// （品阶、类别、攻防、耐久、六维、特效、服用/使用效果、铭文、市价），
// 再由上层追加 AI 生成的说书描述。纯函数、无副作用。
import { CATALOG_INDEX, makeCatalogItem } from "../../data/items/catalog.js";
import { consumableOfItem } from "../../data/items/catalogOps.js";
import { CATEGORY_LABEL } from "./equipment.js";
import { MOVE_RULES, PARAM_KEYS, effectBrief } from "./itemEffectText.js";
import { recipeForScrollItem } from "./cooking.js";
import { itemTierFact } from "../../data/items/tierNames.js";

const EXTENDED_CAT_LABEL = {
  ...CATEGORY_LABEL,
  food: "食物",
  medicine: "丹药",
  drink: "酒水",
};

const pct = (v) => `${Math.round(v * 100)}%`;

function resolveInspectItem(name, itemObj) {
  const isObj = itemObj && typeof itemObj === "object";
  const resolvedName = (isObj ? itemObj.name : null) || (typeof name === "string" ? name : "");
  const catEntry = (!isObj || !itemObj.noCatalog) && resolvedName ? CATALOG_INDEX[resolvedName] : null;
  const catBuilt = catEntry ? makeCatalogItem(catEntry) : null;
  if (!isObj) {
    return catBuilt || { name: resolvedName, category: "misc" };
  }
  if (!catBuilt) return itemObj;
  // 实例字段优先，缺失的静态字段才由百物录补齐（noCatalog 盾已在上行排除）
  return {
    ...catBuilt,
    ...itemObj,
    effect: itemObj.effect ?? catBuilt.effect,
    sixDim: itemObj.sixDim ?? catBuilt.sixDim,
    consumable: itemObj.consumable ?? catBuilt.consumable,
  };
}

function formatConsumableBrief(consumable) {
  if (!consumable || typeof consumable !== "object") return "";
  const bits = [];
  if (consumable.hpRestore) bits.push(`回血 ${pct(consumable.hpRestore)}`);
  if (consumable.hpRestoreOverTime) {
    const ov = consumable.hpRestoreOverTime;
    const ratio = typeof ov === "number" ? ov : (ov.ratio || 0);
    const turns = typeof ov === "object" ? (ov.turns || 1) : 1;
    if (ratio > 0) bits.push(`持续回血 ${pct(ratio)}×${turns}回合`);
  }
  if (consumable.fullHeal || consumable.skipTurnsHeal) bits.push("气血回满");
  if (consumable.energyRestore) bits.push(`战斗回气 +${consumable.energyRestore}`);
  if (consumable.sixDimTemp && typeof consumable.sixDimTemp === "object") {
    const dims = Object.entries(consumable.sixDimTemp)
      .filter(([, v]) => typeof v === "number" && v > 0)
      .map(([k, v]) => `${k}+${v}`);
    if (dims.length) bits.push(`临时${dims.join("、")}（${consumable.buffDuration || 30}时辰）`);
  }
  if (consumable.combatBuff && typeof consumable.combatBuff === "object") {
    bits.push(consumable.combatBuffNote ? `战前增益：${consumable.combatBuffNote}` : "下场战斗增益");
  }
  if (consumable.teamBuff && typeof consumable.teamBuff === "object") {
    if (typeof consumable.teamBuff.hpRestore === "number") bits.push(`回血 ${pct(consumable.teamBuff.hpRestore)}`);
    const tDims = Object.entries(consumable.teamBuff)
      .filter(([k, v]) => k !== "hpRestore" && typeof v === "number" && v > 0)
      .map(([k, v]) => `${k}+${v}`);
    if (tDims.length) bits.push(`临时${tDims.join("、")}`);
  }
  if (consumable.dispel || consumable.dispelAll) bits.push("战斗解异常");
  if (consumable.rebirthOnce) bits.push("战斗濒死复起一次");
  return bits.join("，");
}

function formatEffectDetails(effect) {
  if (!effect || typeof effect !== "object") return [];
  const out = [];
  for (const r of MOVE_RULES) {
    if (PARAM_KEYS.has(r.key)) continue;
    if (r.key === "baseDamageMultiplier" || r.key === "defenseMultiplier") continue;
    try {
      if (r.when(effect)) {
        const detail = r.text ? r.text(effect) : "";
        out.push(detail && detail !== r.label ? `${r.label}（${detail}）` : r.label);
      }
    } catch { /* 跳过 */ }
  }
  return out;
}

// 供日志「查看物品」使用：返回多行确定性档案文本（永远排在 AI 生成描述之前）。
export function buildItemFactLines(name, itemObj) {
  const item = resolveInspectItem(name, itemObj);
  if (!item || !item.name) return [];

  const lines = [];
  const catLabel = EXTENDED_CAT_LABEL[item.category] || "杂物";
  const qualityLabel = item.quality ? itemTierFact(item) : "寻常";
  const headBits = [`【${qualityLabel}·${catLabel}】`];
  if (item.atk != null) headBits.push(`攻击 +${item.atk}`);
  if (item.def != null) headBits.push(`防御 +${item.def}`);
  if (item.durability != null) headBits.push(`耐久 ${item.durability}`);
  if (item.equipped) headBits.push("已披挂");
  if (item.buyPrice != null || item.sellPrice != null) {
    const buy = item.buyPrice != null ? `买${item.buyPrice}两` : "";
    const sell = item.sellPrice != null ? `卖${item.sellPrice}两` : "";
    headBits.push(`市价 ${[buy, sell].filter(Boolean).join("/")}`);
  }
  lines.push(headBits.join(" · "));

  const sixEntries = Object.entries(item.sixDim || {}).filter(([, v]) => typeof v === "number" && v !== 0);
  if (sixEntries.length) {
    lines.push(`六维加成：${sixEntries.map(([k, v]) => `${k}${v > 0 ? `+${v}` : v}`).join("、")}`);
  }

  const effDetails = formatEffectDetails(item.effect);
  if (effDetails.length) {
    lines.push(`特效：${effDetails.join("；")}`);
  }

  const recipe = recipeForScrollItem(item);
  if (recipe) {
    lines.push(`使用效果：研读学会菜谱「${recipe.name}」（${recipe.technique}：${recipe.materials.join(" + ")}）`);
  } else {
    const consumableText = formatConsumableBrief(consumableOfItem(item));
    if (consumableText) lines.push(`服用效果：${consumableText}`);
  }

  if (item.inscription) {
    lines.push(`铭文：${item.inscription}`);
  }

  return lines;
}

// 供 ItemActionMenu 弹窗使用：返回简明确定性字段行数组（不占过多弹窗高度）。
export function buildItemMenuFacts(item) {
  const resolved = resolveInspectItem(typeof item === "string" ? item : item?.name, typeof item === "object" ? item : null);
  if (!resolved || !resolved.name) return [];
  const rows = [];
  const statBits = [];
  if (resolved.atk != null) statBits.push(`攻击 +${resolved.atk}`);
  if (resolved.def != null) statBits.push(`防御 +${resolved.def}`);
  if (resolved.durability != null) statBits.push(`耐久 ${resolved.durability}`);
  if (resolved.sellPrice != null) statBits.push(`卖价 ${resolved.sellPrice}两`);
  if (statBits.length) rows.push(statBits.join(" · "));

  const eff = effectBrief(resolved.effect, resolved.sixDim);
  if (eff) rows.push(`特效/加成：${eff}`);

  const recipe = recipeForScrollItem(resolved);
  if (recipe) {
    rows.push(`研读解锁：「${recipe.name}」`);
  } else {
    const cText = formatConsumableBrief(consumableOfItem(resolved));
    if (cText) rows.push(`服用：${cText}`);
  }
  return rows;
}
