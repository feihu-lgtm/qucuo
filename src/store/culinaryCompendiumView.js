// COOK-8B 《百味锅谱》《风物食志》四页签数据层（设计稿 L207）——只读 store 视图，零 UI、零内联样式。
// 四页签：锅具谱（x/18）、风物录（x/名录实有 + ★奇珍纪念册）、百味谱（27 技法/15 味型/私房菜）、食客与分号志。
// 「曾得」口径：世界.灶艺.风物录已见（terroirResonanceRule 每时辰扫背包幂等只增写入）∪ 当前持有——
// 吃掉/卖掉后计数不降。旧档无字段全空兜底，零炸。
import { gameStore } from "./gameStore.js";
import { COOKWARE, FLAVORS, TECHNIQUES, TECHNIQUE_IDS } from "../domain/rules/economy/cooking.js";
import { cookLedgerOf, knownFlavors, knownTechniques } from "../domain/rules/economy/cookArt.js";
import { CATALOG_INDEX } from "../domain/data/items/catalog.js";
import { pouchZoneOf } from "../domain/rules/economy/pouch.js";
import { heldItemNames, readTerroirLedger, INGREDIENT_ORIGIN, TERROIR_RESONANCE, resonanceProgress, cookwareFoundFlagOf } from "../domain/rules/economy/terroirResonance.js";
import { readFoodNetwork, SHOP_SITE_BY_KEY } from "../domain/rules/kitchen/foodNetwork.js";
import { readDuelLedger } from "../domain/rules/kitchen/chefDuel.js";
import ingredientItems from "../content/item/ingredients-1.js";

// 风物录目录：食材袋可装（pouchZoneOf 非空）的名录条目——对象形状各异，统一补 tags。
export function ingredientCatalog() {
  const out = [];
  for (const [name, it] of Object.entries(CATALOG_INDEX)) {
    const obj = it && typeof it === "object" && it.name ? it : { name, tags: it?.tags || [] };
    const zone = pouchZoneOf(obj);
    if (!zone) continue;
    out.push({ name, zone, quality: obj.quality || "白", origin: INGREDIENT_ORIGIN[name] || null });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, "zh"));
}

// 锅具谱：18 口逐口 {name,quality,district,owned,desc}——owned=曾得（已见账∪持有∪cookware_found_ 旗），灶房自带旧铁锅恒 owned。
export function cookwareCompendium(state) {
  const ledger = readTerroirLedger(state?.varTree);
  const held = heldItemNames(state);
  const flags = state?.flags || [];
  const owned = (name) => {
    const flag = cookwareFoundFlagOf(name);
    return name === "溪边旧铁锅" || held.has(name) || ledger.seen.includes(name) || (flag ? flags.includes(flag) : false);
  };
  const entries = COOKWARE.map((c) => ({
    name: c.name,
    quality: c.quality || "白",
    desc: c.desc || "",
    owned: owned(c.name),
  }));
  return { entries, owned: entries.filter((e) => e.owned).length, total: entries.length };
}

// 风物录：目录逐条 {name,zone,quality,origin,seen} x/实有 + ★奇珍纪念册（名字/来历/哪天得的）。
export function ingredientCompendium(state) {
  const ledger = readTerroirLedger(state?.varTree);
  const held = heldItemNames(state);
  const catalog = ingredientCatalog();
  const entries = catalog.map((e) => ({ ...e, seen: held.has(e.name) || ledger.seen.includes(e.name) }));
  const treasures = Object.entries(ledger.treasures)
    .map(([name, t]) => ({ name, origin: t?.origin || "", day: t?.day ?? null, stars: t?.stars ?? null, treasureId: t?.treasureId || null }))
    .sort((a, b) => (a.day ?? 0) - (b.day ?? 0) || a.name.localeCompare(b.name, "zh"));
  return { entries, seen: entries.filter((e) => e.seen).length, total: entries.length, treasures };
}

// 百味谱：27 技法 {id,name,unlocked,uses} / 15 味型同构 / 私房菜全列（ledger.privateRecipes）。
export function flavorCompendium(state) {
  const ledger = cookLedgerOf(state);
  const techs = knownTechniques(ledger);
  const flavs = knownFlavors(ledger);
  const techniques = TECHNIQUE_IDS.map((id) => ({
    id,
    name: TECHNIQUES[id]?.name || id,
    unlocked: techs.includes(id),
    uses: ledger?.techUses?.[id] || 0,
  }));
  const flavors = FLAVORS.map((f) => ({
    id: f.id,
    name: f.name || f.id,
    unlocked: flavs.includes(f.id),
    uses: ledger?.flavorUses?.[f.id] || 0,
  }));
  const privateRecipes = (ledger?.privateRecipes || []).map((r) => ({ name: r.name, techniqueId: r.techniqueId, flavorId: r.flavorId || null, score: r.score || 0 }));
  return {
    techniques, flavors, privateRecipes,
    counts: { techniques: techniques.filter((t) => t.unlocked).length, techniqueTotal: techniques.length, flavors: flavors.filter((f) => f.unlocked).length, flavorTotal: flavors.length, privateRecipes: privateRecipes.length },
  };
}

// 食客与分号志：常客=踢馆账收服的厨侠（世界.踢馆）；分号=食业账 shops 逐号 + 徒弟名录。旧档空账零炸。
export function networkCompendium(state) {
  const net = readFoodNetwork(state?.varTree);
  const duels = readDuelLedger(state?.varTree);
  const regulars = Object.entries(duels)
    .filter(([, v]) => v && typeof v === "object" && v.won)
    .map(([k, v]) => ({ key: k, name: v.name || k, score: v.score ?? null, day: v.day ?? null }));
  const shops = Object.entries(net.shops).map(([key, s]) => {
    const site = SHOP_SITE_BY_KEY[key] || null;
    return {
      key,
      district: site?.district || s?.district || "",
      room: site?.room || s?.room || "",
      managerId: s?.managerId || null,
      dishes: Array.isArray(s?.dishes) ? s.dishes : [],
      till: Number(s?.till) || 0,
    };
  });
  const apprentices = Object.entries(net.apprentices).map(([npcId, a]) => ({
    npcId, 厨艺: a?.厨艺 ?? 0, 掌柜: a?.掌柜 ?? 0, 胆气: a?.胆气 ?? 0, graduated: !!a && a.厨艺 >= 60 && a.掌柜 >= 50,
  }));
  return { regulars, shops, apprentices, pantry: net.pantry };
}

// 地方风物共鸣页（并入风物录页签数据）：逐地 {district,cookware,ingredients,complete,missing,resonant}
export function resonanceCompendium(state) {
  const ledger = readTerroirLedger(state?.varTree);
  return TERROIR_RESONANCE.map((spec) => {
    const prog = resonanceProgress(state, spec);
    return {
      district: spec.district,
      cookware: spec.cookware,
      ingredients: [...spec.ingredients],
      complete: prog.complete,
      missing: prog.missing,
      resonant: ledger.resonance.includes(spec.district),
    };
  });
}

export function culinaryCompendiumView() {
  const state = gameStore.getState();
  return {
    cookware: cookwareCompendium(state),
    ingredients: ingredientCompendium(state),
    flavors: flavorCompendium(state),
    network: networkCompendium(state),
    resonance: resonanceCompendium(state),
  };
}
