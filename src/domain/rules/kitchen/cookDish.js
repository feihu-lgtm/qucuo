// 起灶统一·线 2 做菜规则（W1-B）：统一 cookDish + 菜库 8 样上限挤出打包入囊 + 成菜四用法。
// 全确定性纯函数，零 AI、零 UI；落账形状 {changes:{varTree|inv|char}} 与既有 applyResult 通道一致。
// 评分链与 venue.js 实结同口径：包浆+奇书+风物共鸣三段 synergyBonus、LORE-1c 合一地板，
// 全部复用域内既有纯函数，零重写零平行系统。菜库条目严格遵循契约 normalizeDishEntry 形状。
import { COOKWARE, canUseTechnique, genericDishEffect, matchRecipe } from "../economy/cooking.js";
import { cookLedgerOf, cookScore, judgeFlavor, knownTechniques, recordCook, recordDishEntry, withCookLedger } from "../economy/cookArt.js";
import { patinaEffectOf, recordPatinaCook } from "../economy/cookAlchemy.js";
import { tomeCookSynergyBonus } from "../lore/tomeArts.js";
import { tomeUnityScoreFloor } from "../lore/tomeUnity.js";
import { terroirSynergyBonus } from "../economy/terroirResonance.js";
import { dayOfTime } from "../economy/pouch.js";
import { consumeBackpackThenPantry } from "./kitchenPantry.js";
import { DISH_STORE_CAP, normalizeDishEntry, readStove } from "./qizaoLedger.js";
import { cookDimsOf, practiceFromDish, techniquePracticeKeys, withDishPractice } from "./kitchenMartial.js";

export const DISH_USES = Object.freeze(["store", "eat", "gift", "pack"]);
export const GIFT_DISH_FAVOR = 4; // 赠人成事：人情 +4（确定性，与见义勇为小礼同量级）

const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

const itemName = (it) => (typeof it === "string" ? it : it?.name);

// 背包检索并消耗材料（与 venue.cookScoreBasis 同口径：按名取实物，保障新鲜度/奇珍字段入评分）
export function consumeMaterials(inv, materials = []) {
  const next = [...(inv || [])];
  const used = [];
  for (const m of materials) {
    const idx = next.findIndex((it) => itemName(it) === m);
    if (idx < 0) return { ok: false, missing: m, nextInventory: next, usedItems: used };
    used.push(...next.splice(idx, 1));
  }
  return { ok: true, nextInventory: next, usedItems: used };
}

// 评分链：venue.cookScoreBasis 同口径三段 synergyBonus + 合一地板后总分
export function dishScoreInput(state, { ledger, techniqueId, cookware, usedItems, recipe, flavorId, practiceKeys = null }) {
  const day = dayOfTime(state.time);
  const patina = patinaEffectOf(ledger, cookware?.name);
  const synergyBonus = (patina?.synergyBonus || 0) + tomeCookSynergyBonus(state) + terroirSynergyBonus(state.varTree, usedItems);
  const score = cookScore({
    special: state.char?.special, ledger, techniqueId, cookware, items: usedItems, recipe, flavorId, day, synergyBonus,
    martialDims: cookDimsOf(state.char), practiceKeys, // PR C1：开关开时外功/内功读十八功
  });
  const unityFloor = tomeUnityScoreFloor(state, usedItems);
  const effectiveTotal = unityFloor && score.total < unityFloor ? unityFloor : score.total;
  return { score, effectiveTotal, patina, day };
}

// 打包菜入囊的物品形状：成品食物，名字即菜名，份数随物
export function packedDishItem(entry) {
  const e = normalizeDishEntry(entry);
  return {
    name: e.name,
    category: "misc",
    quality: "白",
    tags: ["食品", "打包菜"],
    desc: e.menuDesc || `打包好的${e.name}，${e.portions} 份。`,
    portions: e.portions,
    dishScore: e.base,
  };
}

// 菜库入库：至多 DISH_STORE_CAP 样，溢出最旧者挤出打包入囊（不丢菜）。
// 同名同做菜人的菜叠份数（设计稿「同名菜叠份数」，苏唐做的另算一样）：原位叠，不占新位、不挤别的菜，
// 基础分取两锅里高的一锅，菜牌、用料、技法沿用先入库那一锅。
export function addToDishStore(store, entry, cap = DISH_STORE_CAP) {
  const current = (store || []).map(normalizeDishEntry);
  const incoming = normalizeDishEntry(entry);
  const same = incoming.name ? current.findIndex((d) => d.name === incoming.name && d.by === incoming.by) : -1;
  if (same >= 0) {
    const held = current[same];
    const merged = { ...held, portions: held.portions + incoming.portions, base: Math.max(held.base, incoming.base) };
    return { store: [...current.slice(0, same), merged, ...current.slice(same + 1)], evicted: [], stacked: true };
  }
  const list = [...current, incoming];
  const overflow = Math.max(0, list.length - cap);
  const evicted = list.slice(0, overflow);
  return { store: list.slice(overflow), evicted, stacked: false };
}

// 菜库份数扣减：portions-1，归零除名。找不到条目返 null。
export function consumeStorePortion(store, seq) {
  const list = (store || []).map(normalizeDishEntry);
  const idx = list.findIndex((d) => d.seq === seq);
  if (idx < 0) return null;
  const entry = { ...list[idx], portions: list[idx].portions - 1 };
  const next = entry.portions > 0 ? [...list.slice(0, idx), entry, ...list.slice(idx + 1)] : [...list.slice(0, idx), ...list.slice(idx + 1)];
  return { store: next, entry: list[idx] };
}

// 驻灶账写回：只写 dishStore（做菜线独占字段），其他字段一字不动
const withDishStore = (store) => (prev) => {
  const world = obj(prev?.世界);
  const stove = obj(world.驻灶);
  return { ...(prev || {}), 世界: { ...world, 驻灶: { ...stove, dishStore: store } } };
};

const favorOf = (varTree, name) => Number(varTree?.角色?.[name]?.好感度);
const withFavor = (name, delta) => (prev) => {
  const cur = favorOf(prev, name);
  const base = Number.isFinite(cur) ? cur : 10; // 与 INITIAL_FAVORABILITY 同基准
  return {
    ...(prev || {}),
    角色: { ...(prev?.角色 || {}), [name]: { ...(prev?.角色?.[name] || {}), 好感度: clamp(base + delta, -100, 100) } },
  };
};

/**
 * 统一 cookDish：做一道菜。gates：料在背包（传入 pantry 时先背包后库房）、技法已会、锅开得了这门火。
 * use: store（默认入库）| eat（自吃）| gift（赠人，须 target）| pack（打包入囊）。
 * 入库满 8 样挤出最旧者打包入囊，不丢菜。纯函数不落盘；返回 applyResult 形状或 {refuse}。
 */
export function cookDish(state, {
  materials = [], techniqueId = "炖", cookware = null, flavorId: flavorIdArg = null,
  dishName = null, portions = 1, by = "玩家", use = "store", target = null,
  district = null, inner = null, pantry = null, practiceKeys: practiceKeysArg = null,
} = {}) {
  if (!Array.isArray(materials) || materials.length === 0) return { refuse: "没下料，巧妇难为。" };
  if (!DISH_USES.includes(use)) return { refuse: `不知什么叫「${use}」。` };
  if (use === "gift" && !target) return { refuse: "赠人得有个人在场。" };
  const pot = cookware || COOKWARE.find((c) => c.default) || COOKWARE[0];
  const ledger = cookLedgerOf(state);
  if (!knownTechniques(ledger).includes(techniqueId)) return { refuse: `「${techniqueId}」这门技法还没练成。` };
  if (!canUseTechnique(techniqueId, pot)) return { refuse: `${pot.name}开不了「${techniqueId}」的火。` };
  const cookDay = dayOfTime(state.time);
  const consumed = pantry
    ? consumeBackpackThenPantry(state.inv, pantry.items, materials, cookDay, { unshelve: pantry.kind === "home" })
    : consumeMaterials(state.inv, materials);
  if (!consumed.ok) {
    return { refuse: pantry ? `背包与${pantry.label || "库房"}里都没有${consumed.missing}。` : `背包里没有${consumed.missing}。` };
  }

  const materialNames = materials.map((m) => itemName(m) || m);
  const recipe = matchRecipe(materialNames, techniqueId, ledger.unlockedRecipes || []);
  const flavorId = judgeFlavor(flavorIdArg, materialNames, ledger);
  // PR C1：十八功练功键 = 技法映射 + 前哨判出的功法（同键取大）；开关关时为 null
  const md = cookDimsOf(state.char);
  const practiceKeys = md ? (practiceKeysArg || techniquePracticeKeys(techniqueId)) : null;
  const { score, effectiveTotal, patina, day } = dishScoreInput(state, { ledger, techniqueId, cookware: pot, usedItems: consumed.usedItems, recipe, flavorId, practiceKeys });

  // 菜名：显式给名 > 命中菜谱名 > 技法+主料合成
  const name = dishName || recipe?.name || `${techniqueId}${materialNames[0] || "杂烩"}`;
  // 出菜流水 seq 与菜库条目同号：先有流水号再落库，全账唯一
  const seq = (Number.isFinite(ledger.dishSeq) ? ledger.dishSeq : 0) + 1;
  const entry = normalizeDishEntry({
    seq, name, materials: materialNames, techniqueId, flavorId, cookwareId: pot.id || pot.name,
    base: effectiveTotal, parts: score.parts, menuDesc: recipe?.desc || null, by, portions,
  });

  // 灶艺账：技法/味型熟练 + 出菜流水 + 包浆（与 venue 实结同通道）
  let nextLedger = recordCook(ledger, { techniqueId, flavorId, day, potGain: 0 }).ledger;
  if (district) {
    nextLedger = recordDishEntry(nextLedger, { name, district, inner, time: state.time, score: effectiveTotal });
  } else {
    // 无据点（借灶/野炊）不出流水条目，但 seq 只增不改——菜库条目全账唯一，满额挤位不会撞号
    nextLedger = { ...nextLedger, dishSeq: (Number.isFinite(nextLedger.dishSeq) ? nextLedger.dishSeq : 0) + 1 };
  }
  nextLedger = recordPatinaCook(nextLedger, { cookwareName: pot.name, techniqueId, flavorId, score: effectiveTotal });

  // 四用法分派
  const logs = [];
  // 出菜练功：一锅单次落账（份数另算的二次 cookDish 只取最后那次结果落账，不双记）
  const practiced = md ? practiceFromDish(state, techniqueId, practiceKeys) : null;
  const baseChar = practiced?.char ?? state.char;
  let dishStoreOps = null;
  let packed = null;
  let hpDelta = 0;
  if (use === "store") {
    const cur = readStove(state.varTree).dishStore;
    const res = addToDishStore(cur, entry);
    dishStoreOps = res;
    if (res.evicted.length) {
      packed = res.evicted.map(packedDishItem);
      logs.push({ t: "sys", text: `  菜库满了，${res.evicted.map((e) => e.name).join("、")}打包入囊。` });
    }
  } else if (use === "pack") {
    packed = [packedDishItem(entry)];
  } else if (use === "eat") {
    const eff = genericDishEffect(techniqueId, pot, state.char?.hp?.[1] ?? 100);
    hpDelta = eff.hpDelta;
  }

  const changes = {
    varTree: (prev) => {
      let vt = withCookLedger(nextLedger)(prev);
      if (dishStoreOps) vt = withDishStore(dishStoreOps.store)(vt);
      if (use === "gift") vt = withFavor(target, GIFT_DISH_FAVOR)(vt);
      return vt;
    },
    inv: packed ? [...consumed.nextInventory, ...packed] : consumed.nextInventory,
  };
  if (hpDelta) {
    const maxHp = baseChar?.hp?.[1] ?? 100;
    const cur = Array.isArray(baseChar?.hp) ? baseChar.hp[0] : maxHp;
    changes.char = { ...(baseChar || {}), hp: [clamp(cur + hpDelta, 0, maxHp), maxHp] };
  }
  if (practiced) logs.push(...practiced.logs);
  return {
    changes: practiced ? withDishPractice(changes, practiced, state.skills) : changes,
    practiceKeys,
    dish: entry,
    score,
    effectiveTotal,
    patina,
    logs,
    usedItems: consumed.usedItems,
    ...(pantry ? { pantry, nextPantry: consumed.nextPantry, fromPantry: consumed.fromPantry, day } : {}),
  };
}

/**
 * 菜库四用法（已入库的菜）：eat 自吃回血 / gift 赠人涨人情 / pack 打包入囊 / store 无操作（已在库）。
 * 份数-1，归零除名。找不到 seq 返 {refuse}。
 */
export function useStoredDish(state, seq, use, { target = null } = {}) {
  if (!DISH_USES.includes(use) || use === "store") return { refuse: "已经在库里了。" };
  if (use === "gift" && !target) return { refuse: "赠人得有个人在场。" };
  const cur = readStove(state.varTree).dishStore;
  const consumedEntry = consumeStorePortion(cur, seq);
  if (!consumedEntry) return { refuse: "库里没这道菜。" };
  const entry = consumedEntry.entry;
  const pot = COOKWARE.find((c) => (c.id || c.name) === entry.cookwareId) || COOKWARE[0];

  const changes = { varTree: withDishStore(consumedEntry.store) };
  const logs = [];
  if (use === "pack") {
    changes.inv = [...(state.inv || []), packedDishItem({ ...entry, portions: 1 })];
  } else if (use === "eat") {
    const eff = genericDishEffect(entry.techniqueId, pot, state.char?.hp?.[1] ?? 100);
    const maxHp = state.char?.hp?.[1] ?? 100;
    const curHp = Array.isArray(state.char?.hp) ? state.char.hp[0] : maxHp;
    changes.char = { ...(state.char || {}), hp: [clamp(curHp + eff.hpDelta, 0, maxHp), maxHp] };
  } else if (use === "gift") {
    changes.varTree = (prev) => withFavor(target, GIFT_DISH_FAVOR)(withDishStore(consumedEntry.store)(prev));
  }
  return { changes, entry, logs };
}
