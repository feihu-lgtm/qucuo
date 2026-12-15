// 「必须有专图」的物品清单（设计稿「曲措物品图设计稿」L0 专图规则，另加锅具谱）。
// 守门测试 scripts/art/itemArtRequired.test.js 用它核对：命中规则却没有专图的物品，必须列在
// itemArtPending.json 里，清单只许变短——出完图登记进 ITEM_NAME_ART 后要同步划掉。
import { CATALOG, COOKWARE_GOODS, DIVINE_ARMS, HERO54_GOODS, LEGENDARY } from "../../src/domain/data/items/catalog.js";
import { itemFormOf } from "../../src/domain/data/items/itemForms.js";
import { ADVENTURER_POOL } from "../../src/domain/data/adventurers/adventurers.js";
import { ADVENTURER_POOL_IP, FIXED_OC_REGISTRY } from "../../src/domain/data/adventurers/adventurersIP.js";
import { ITEM_NAME_ART } from "../../src/domain/data/art/artManifest.js";

// 丹药酒食这类吃掉就没的东西，形制图就够了，不进任务信物的专图要求。
const CONSUMABLE_FORM = /^(food\.|ingredient\.|recipe$|misc\.(pill|powder|salve|wine|tea)$)/;
const hasTag = (it, ...tags) => (it.tags || []).some((t) => tags.includes(t));

// OC 的视觉锚定物：carry 与 stealables 里 cherish 最高的一件；并列时兵器优先，再按定义次序。
function anchorItemOf(oc) {
  const list = [
    ...(oc.carry || []).map((c, i) => ({ name: c.name, cherish: c.cherish || 0, weapon: CATALOG_BY_NAME[c.name]?.category === "weapon", i })),
    ...(oc.stealables?.equipment || []).map((e, i) => ({ name: e.name, cherish: e.cherish || 0, weapon: false, i: 1000 + i })),
  ].filter((x) => x.name);
  list.sort((a, b) => (b.cherish - a.cherish) || (Number(b.weapon) - Number(a.weapon)) || (a.i - b.i));
  return list[0]?.name || null;
}
const CATALOG_BY_NAME = Object.fromEntries(CATALOG.map((e) => [e.name, e]));

// 返回 Map：物品名 → 命中的第一条规则说明。
export function requiredItemArt() {
  const out = new Map();
  // 配方不出图（界面用菜肴图合成配方笺），任何规则都不要求它有专图。
  const need = (name, why) => {
    if (name && !out.has(name) && itemFormOf({ ...CATALOG_BY_NAME[name], name }) !== "recipe") out.set(name, why);
  };
  for (const it of CATALOG) if (it.quality === "红" || it.quality === "橙") need(it.name, "橙红档");
  for (const it of [...LEGENDARY, ...DIVINE_ARMS]) need(it.name, "传说神兵");
  for (const it of CATALOG) if (it.named || it.uniqueArtifact) need(it.name, "具名孤品");
  for (const oc of [...ADVENTURER_POOL, ...ADVENTURER_POOL_IP, ...FIXED_OC_REGISTRY]) need(anchorItemOf(oc), "人物锚定物");
  for (const it of HERO54_GOODS) if (it.category === "weapon") need(it.name, "节气英雄兵刃");
  for (const it of CATALOG) {
    if (hasTag(it, "任务", "信物") && !it.consumable && !CONSUMABLE_FORM.test(itemFormOf(it) || "")) need(it.name, "任务信物");
  }
  for (const it of COOKWARE_GOODS) need(it.name, "锅具");
  for (const it of CATALOG) if (hasTag(it, "食材", "调料", "调味品")) need(it.name, "食材");
  for (const it of CATALOG) if (hasTag(it, "菜肴")) need(it.name, "菜肴");
  return out;
}

export function hasExactItemArt(name) {
  if (Object.hasOwn(ITEM_NAME_ART, name)) return true;
  const prefix = `${name}:`;
  return Object.keys(ITEM_NAME_ART).some((k) => k.startsWith(prefix));
}

export function missingRequiredItemArt() {
  return [...requiredItemArt()].filter(([name]) => !hasExactItemArt(name)).map(([name, why]) => ({ name, why }));
}
