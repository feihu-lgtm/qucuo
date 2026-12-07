// COOK-8B 《百味锅谱》《风物食志》四页签数据层（设计稿 L207）——只读 store 视图，零 UI、零内联样式。
// 四页签：锅具谱（x/18）、风物录（x/名录实有 + ★奇珍纪念册）、百味谱（27 技法/15 味型/私房菜）、食客与分号志。
// 「曾得」口径：世界.灶艺.风物录已见（terroirResonanceRule 每时辰扫背包幂等只增写入）∪ 当前持有——
// 吃掉/卖掉后计数不降。旧档无字段全空兜底，零炸。
import { gameStore } from "./gameStore.js";
import { COOKWARE, FLAVORS, TECHNIQUES, TECHNIQUE_IDS, cookwareSources } from "../domain/rules/economy/cooking.js";
import { cookLedgerOf, knownFlavors, knownTechniques } from "../domain/rules/economy/cookArt.js";
import { CATALOG_INDEX } from "../domain/data/items/catalog.js";
import { pouchZoneOf } from "../domain/rules/economy/pouch.js";
import { heldItemNames, readTerroirLedger, INGREDIENT_ORIGIN, TERROIR_RESONANCE, TERROIR_SYNERGY_BONUS, TERROIR_FIRST_MEET_BONUS, resonanceProgress, cookwareFoundFlagOf } from "../domain/rules/economy/terroirResonance.js";
import { readFoodNetwork, SHOP_SITE_BY_KEY } from "../domain/rules/kitchen/foodNetwork.js";
import { readDuelLedger } from "../domain/rules/kitchen/chefDuel.js";
import ingredientItems from "../content/item/ingredients-1.js";
import { RESIDENT_NPCS } from "../domain/data/npc/residentNpcs.js";
import { NPC_POOL } from "../domain/data/npc/npcPool.js";
import { ADVENTURER_POOL } from "../domain/data/adventurers/adventurers.js";
import { ADVENTURER_POOL_IP } from "../domain/data/adventurers/adventurersIP.js";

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

// 锅具属性加成白描（回血按技法、增益回合按技法、灶性），给图鉴展示用——只读数据，不另算。
export function cookwareBonusText(c) {
  const pct = (v) => `${Math.round(Number(v) * 100)}%`;
  const tech = (t) => (t === "all" ? "全技法" : t);
  const parts = [];
  const hp = Object.entries(c?.hpBonus || {});
  if (hp.length) parts.push(`回血 ${hp.map(([t, v]) => `${tech(t)} +${pct(v)}`).join("、")}`);
  const turns = Object.entries(c?.turnsBonus || {});
  if (turns.length) parts.push(`增益 ${turns.map(([t, v]) => `${tech(t)} +${v} 回合`).join("、")}`);
  return parts.join("；");
}

// 「交情深了会相赠」只有在某位 NPC 的随身物或可偷物里真带着这口锅时才走得通（planNpcGift 只从家当里挑）。
// 名册里没人带的，图鉴不列这条虚线索；数据日后补上，这里自动放行。
function carriedNames(list) {
  const out = new Set();
  for (const npc of list || []) {
    for (const raw of [...(npc?.carry || []), ...(npc?.carriedItems || []), ...(npc?.stealables?.equipment || []), ...(npc?.stealables?.sundries || [])]) {
      const n = typeof raw === "string" ? raw : raw?.name;
      if (n) out.add(n);
    }
  }
  return out;
}
export const GIFTABLE_ITEM_NAMES = carriedNames([...Object.values(RESIDENT_NPCS), ...NPC_POOL, ...ADVENTURER_POOL, ...ADVENTURER_POOL_IP]);
export function reachableCookwareSources(c) {
  const giftLine = c?.gift ? `${c.gift}交情深了会相赠` : null;
  return cookwareSources(c).filter((line) => line !== giftLine || GIFTABLE_ITEM_NAMES.has(c.name));
}

// 锅具谱：18 口逐口 {name,quality,origin,traits,bonus,sources,camp,owned,desc}——owned=曾得（已见账∪持有∪cookware_found_ 旗），灶房自带旧铁锅恒 owned。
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
    origin: c.origin || "",
    traits: Array.isArray(c.traits) ? [...c.traits] : [],
    camp: !!c.camp,
    bonus: cookwareBonusText(c),
    sources: reachableCookwareSources(c), // 复用规则层全部来路，滤掉实际拿不到的「相赠」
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
  // score 展示「最好一回」= bestScore（复刻最高）回落登记分；登记分本身不在这里改
  const privateRecipes = (ledger?.privateRecipes || []).map((r) => ({ name: r.name, techniqueId: r.techniqueId, flavorId: r.flavorId || null, score: Number(r.bestScore ?? r.score) || 0, registeredScore: Number(r.score) || 0 }));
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

// 地方风物共鸣激活后的加成（数值来自规则层常量，图鉴只展示）
export const RESONANCE_BONUS = Object.freeze({ synergy: TERROIR_SYNERGY_BONUS, firstMeet: TERROIR_FIRST_MEET_BONUS });

export function culinaryCompendiumView(state = gameStore.getState()) {
  return {
    resonanceBonus: RESONANCE_BONUS,
    cookware: cookwareCompendium(state),
    ingredients: ingredientCompendium(state),
    flavors: flavorCompendium(state),
    network: networkCompendium(state),
    resonance: resonanceCompendium(state),
  };
}
