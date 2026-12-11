// 灶房库房解析、店铺按菜谱备料（按日补货）与「先背包后库房」扣料纯规则。
// - 自有家园 4 处（kind: "own"）：直连 homestead.js 现有库房（qucuo_chest_<house>），食材、调料与炊具全量上灶，
//   预览与扣用时经 unshelveItem 折算储物架 3 倍保鲜；绝不自动补货，清空保持空箱。
// - 其余 18 处店灶/门派灶/公共灶：依据 RECIPES（招牌核心菜谱 + 同域常规 unlockType==="normal" 菜谱，绝不含大厨亲授）
//   用 CATALOG_INDEX / makeNamedItem 确定性生成不坏常备库房；读时不落盘，仅在开火真正消耗后写入 qucuo_pantry_<kitchenId>，
//   同一游戏日内持续扣减，跨日自动按菜谱补齐。
// - 野炊场景返回 null，严格只用行囊。未知或非规范 venueId（如单测占位 id）返回 null。
import { CATALOG_INDEX, makeNamedItem } from "../../data/items/catalog.js";
import { RECIPES } from "../economy/cooking.js";
import { unshelveItem } from "../economy/cookArt.js";
import { dayOfTime } from "../economy/pouch.js";
import { homesteadHouseOf, loadChest, saveChest } from "../map/homestead.js";
import { borrowRuleOf } from "./kitchenBorrow.js";
import { readStove } from "./qizaoLedger.js";

const PANTRY_PREFIX = "qucuo_pantry_";

const HOME_KITCHEN_HOUSE = Object.freeze({
  kitchen_xibian: "溪边小屋",
  kitchen_shanbie: "山间别墅",
  kitchen_bieyuan: "弟子别院",
  kitchen_shuwang: "蜀王庄",
});

const HOUSE_DISTRICT = Object.freeze({
  溪边小屋: "鱼定村",
  山间别墅: "天都镇",
  弟子别院: "雪山派",
  蜀王庄: "锦官城",
});

const VENUE_PANTRY_SPEC = Object.freeze({
  // ── 付炭火费 / 交情免（6 处）──
  kitchen_laosun: Object.freeze({
    label: "老孙饭馆库房",
    regions: ["KAN", "CHU"],
    coreRecipes: ["牦牛骨汤", "回锅肉", "油酥肉"],
    techniques: ["炖", "炒", "烧", "焖", "凉拌"],
    recipeLimit: 8,
    qty: 3,
  }),
  kitchen_xingjiao: Object.freeze({
    label: "行脚楼库房",
    regions: ["CHU", "KAN", "YUN"],
    coreRecipes: ["松茸蒸鸡", "回锅肉", "鱼香肉丝", "小锅米线"],
    techniques: ["炒", "炖", "蒸", "烧", "炸"],
    recipeLimit: 10,
    qty: 3,
  }),
  kitchen_dache: Object.freeze({
    label: "大车店库房",
    regions: ["CHU"],
    coreRecipes: ["回锅肉", "鱼香肉丝", "油酥肉"],
    techniques: ["炒", "炖", "卤", "烧", "凉拌"],
    recipeLimit: 8,
    qty: 3,
  }),
  kitchen_qingyilou: Object.freeze({
    label: "青衣楼库房",
    regions: ["KAN", "CHU"],
    coreRecipes: ["松茸蒸鸡", "牦牛骨汤", "鱼香肉丝"],
    techniques: ["蒸", "炖", "炒", "烩", "煨"],
    recipeLimit: 10,
    qty: 3,
  }),
  kitchen_changqing: Object.freeze({
    label: "长青春茶馆库房",
    regions: ["KAN", "ZAN"],
    coreRecipes: ["牦牛骨汤", "烤乳扇", "烧饵块"],
    techniques: ["炖", "烤", "烙", "焖"],
    recipeLimit: 8,
    qty: 3,
  }),
  kitchen_liehuo: Object.freeze({
    label: "烈火铜锅肆库房",
    regions: ["XIY"],
    coreRecipes: ["牦牛骨汤", "油酥肉"],
    techniques: ["烤", "炖", "爆", "焖"],
    recipeLimit: 10,
    qty: 3,
  }),

  // ── 交情 / 门槛差事（3 处）──
  kitchen_mengji: Object.freeze({
    label: "孟记炉火间料架",
    regions: ["KAN", "CHU"],
    coreRecipes: ["牦牛骨汤", "回锅肉"],
    techniques: ["炖", "煨", "煎", "炒", "烙"],
    recipeLimit: 6,
    qty: 2,
  }),
  kitchen_zuixian: Object.freeze({
    label: "醉仙楼后厨库房",
    regions: ["CHU", "YUN"],
    coreRecipes: ["松茸蒸鸡", "回锅肉", "鱼香肉丝", "见手青炒火腿", "油鸡枞"],
    techniques: ["炒", "蒸", "炖", "烩", "炸", "卤"],
    recipeLimit: 14,
    qty: 4,
  }),
  kitchen_guozhuang: Object.freeze({
    label: "大锅庄总号库房",
    regions: ["ZAN", "KAN", "MEN"],
    coreRecipes: ["牦牛骨汤", "烤乳扇", "烧饵块", "油酥肉"],
    techniques: ["炖", "烤", "焖", "卤", "烙"],
    recipeLimit: 12,
    qty: 4,
  }),

  // ── 门派 / 势力声誉（5 处）──
  kitchen_gaibang_zhoupeng: Object.freeze({
    label: "破庙大灶粮仓",
    regions: ["CHU"],
    coreRecipes: ["牦牛骨汤", "回锅肉"],
    techniques: ["炖", "焖", "煨", "卤"],
    recipeLimit: 6,
    qty: 4,
  }),
  kitchen_heifeng: Object.freeze({
    label: "黑风寨伙房库房",
    regions: ["GUI", "KAN"],
    coreRecipes: ["牦牛骨汤", "回锅肉", "油酥肉"],
    techniques: ["炖", "烤", "卤", "炒", "爆"],
    recipeLimit: 8,
    qty: 3,
  }),
  kitchen_wuxian: Object.freeze({
    label: "酸汤竹灶料房",
    regions: ["GUI", "DIA"],
    coreRecipes: ["折耳根拌豆腐", "小锅米线", "油鸡枞"],
    techniques: ["炖", "凉拌", "腌", "蒸", "焖"],
    recipeLimit: 10,
    qty: 3,
  }),
  kitchen_shidu: Object.freeze({
    label: "试毒灶房药料库",
    regions: ["CHU", "YUN"],
    coreRecipes: ["松茸蒸鸡", "见手青炒火腿", "香煎石屏豆腐"],
    techniques: ["蒸", "炖", "煨", "腌", "凉拌"],
    recipeLimit: 10,
    qty: 3,
  }),
  kitchen_benmen: Object.freeze({
    label: "庄房青稞库房",
    regions: ["ZAN"],
    coreRecipes: ["牦牛骨汤", "烤乳扇"],
    techniques: ["炖", "烤", "蒸", "烘", "烙"],
    recipeLimit: 8,
    qty: 3,
  }),

  // ── 野灶 / 公共灶（4 处）──
  kitchen_yuquan: Object.freeze({
    label: "狼曲灶台公用料筐",
    regions: ["ZAN", "KAN"],
    coreRecipes: ["牦牛骨汤"],
    techniques: ["炖", "烤"],
    recipeLimit: 5,
    qty: 2,
  }),
  kitchen_gongcuo: Object.freeze({
    label: "湖畔灶棚公用料筐",
    regions: ["ZAN", "KAN"],
    coreRecipes: ["牦牛骨汤"],
    techniques: ["炖", "煎", "蒸", "烤"],
    recipeLimit: 5,
    qty: 2,
  }),
  kitchen_duanan: Object.freeze({
    label: "古驿炙棚公用料筐",
    regions: ["MEN"],
    coreRecipes: ["油酥肉"],
    techniques: ["烤", "串", "炖"],
    recipeLimit: 5,
    qty: 2,
  }),
  kitchen_xiongshankou: Object.freeze({
    label: "熊山口灶棚公用料筐",
    regions: ["MEN", "KAN"],
    coreRecipes: ["牦牛骨汤"],
    techniques: ["炖", "煨", "焖"],
    recipeLimit: 5,
    qty: 2,
  }),
});

const itemName = (it) => (typeof it === "string" ? it : it?.name) || "";

const storageOf = () => {
  try {
    return globalThis.localStorage || null;
  } catch {
    return null;
  }
};

const hashSeed = (str) => {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

const rotate = (list, seed) => {
  if (list.length <= 1) return list;
  const offset = seed % list.length;
  return offset === 0 ? list : [...list.slice(offset), ...list.slice(0, offset)];
};

const isStockableRecipe = (r) => (
  Boolean(r)
  && r.unlockType !== "master_teach"
  && !r.noShopRandom
  && Array.isArray(r.materials)
  && r.materials.length > 0
  && r.materials.every((m) => Boolean(CATALOG_INDEX[m]))
);

const isCampStove = (varTree, stove) => {
  if (stove.venueId === "camp") return true;
  const rawScene = varTree?.世界?.驻灶?.scene;
  if (!rawScene) return false;
  if (rawScene === "camp") return true;
  return typeof rawScene === "object" && Boolean(rawScene.kind === "camp" || rawScene.camping || rawScene.cookwareId);
};

function defaultSpecForRule(rule) {
  const base = String(rule.name || rule.id).split("·")[0];
  return {
    label: `${base}库房`,
    regions: ["KAN", "CHU"],
    coreRecipes: ["牦牛骨汤"],
    techniques: ["炖", "炒"],
    recipeLimit: 6,
    qty: 2,
  };
}

function buildVenuePantryStock(kitchenId, spec) {
  const seed = hashSeed(kitchenId);
  const coreNames = new Set(spec.coreRecipes || []);
  const core = [];
  const pickedNames = new Set();
  for (const r of RECIPES) {
    if (coreNames.has(r.name) && isStockableRecipe(r) && !pickedNames.has(r.name)) {
      core.push(r);
      pickedNames.add(r.name);
    }
  }
  const regionSet = new Set(spec.regions || []);
  const techSet = new Set(spec.techniques || []);
  const preferred = [];
  const rest = [];
  for (const r of RECIPES) {
    if (r.unlockType !== "normal" || !regionSet.has(r.region) || pickedNames.has(r.name)) continue;
    if (!isStockableRecipe(r)) continue;
    if (techSet.has(r.technique)) preferred.push(r);
    else rest.push(r);
  }
  const regional = [...rotate(preferred, seed), ...rotate(rest, seed + 7)].slice(0, spec.recipeLimit || 6);
  const needs = new Map();
  const mult = Math.max(1, Number(spec.qty) || 2);
  for (const r of [...core, ...regional]) {
    const perRecipe = new Map();
    for (const m of r.materials) {
      perRecipe.set(m, (perRecipe.get(m) || 0) + 1);
    }
    for (const [m, cnt] of perRecipe.entries()) {
      const want = cnt * mult;
      if (want > (needs.get(m) || 0)) needs.set(m, want);
    }
  }
  const items = [];
  for (const [name, count] of needs.entries()) {
    const template = makeNamedItem(name);
    if (!template) continue;
    for (let i = 0; i < count; i += 1) {
      const copy = { ...template };
      delete copy.bornDay;
      delete copy.shelvedDay;
      items.push(copy);
    }
  }
  return items;
}

function loadVenuePantry(kitchenId, spec, day) {
  const storage = storageOf();
  if (storage) {
    try {
      const raw = storage.getItem(`${PANTRY_PREFIX}${kitchenId}`);
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.day === day && Array.isArray(parsed.items)) {
          return parsed.items.filter(Boolean);
        }
      }
    } catch {
      // 存储损坏时回退按菜谱重建当日默认 stock
    }
  }
  return buildVenuePantryStock(kitchenId, spec);
}

/**
 * 读取当前驻灶可直调的库房（只读、零落盘）：
 * - 返回 { kind: "home" | "venue", key, label, items }，或 null（未驻灶、野炊、未知灶 id）。
 */
export function pantryForState(state, dayArg) {
  const stove = readStove(state?.varTree);
  if (!stove.atStove || isCampStove(state?.varTree, stove)) return null;
  const venueId = typeof stove.venueId === "string" ? stove.venueId : "";
  const day = Number.isFinite(dayArg) ? Math.floor(dayArg) : dayOfTime(state?.time);

  if (venueId) {
    const rule = borrowRuleOf(venueId);
    if (!rule) return null;
    if (rule.kind === "own") {
      const house = HOME_KITCHEN_HOUSE[venueId] || homesteadHouseOf(String(rule.name || "").split("·")[0]);
      if (!house) return null;
      const loaded = loadChest(house);
      return { kind: "home", key: house, label: `${house}库房`, items: Array.isArray(loaded) ? loaded.filter(Boolean) : [] };
    }
    const spec = VENUE_PANTRY_SPEC[venueId] || defaultSpecForRule(rule);
    return { kind: "venue", key: venueId, label: spec.label, items: loadVenuePantry(venueId, spec, day) };
  }

  // 兼容缺少 venueId 的旧自家驻灶存档：需房间名归属家园且与当前据点一致
  const rawRoom = stove.innerRoom || state?.innerRoomName || "";
  const house = homesteadHouseOf(rawRoom);
  const district = stove.district || state?.room?.name || "";
  if (house && (!district || HOUSE_DISTRICT[house] === district)) {
    const loaded = loadChest(house);
    return { kind: "home", key: house, label: `${house}库房`, items: Array.isArray(loaded) ? loaded.filter(Boolean) : [] };
  }
  return null;
}

/** 预览用库房物品列表：自家库房按 unshelveItem 折算架存保鲜，不修改原物件。 */
export function pantryPreviewItems(pantry, day = 0) {
  if (!pantry || !Array.isArray(pantry.items) || !pantry.items.length) return [];
  return pantry.kind === "home" ? pantry.items.map((it) => unshelveItem(it, day)) : pantry.items;
}

/**
 * 严格「先背包后库房」扣料（纯函数，不修改入参数组与对象）。
 * unshelve=true 时对自库房取出的物品执行 unshelveItem(item, day) 以保留储物架 3 倍保鲜折算。
 */
export function consumeBackpackThenPantry(inv, pantryItems, materials = [], day = 0, { unshelve = false } = {}) {
  const nextInventory = [...(inv || [])];
  const nextPantry = [...(pantryItems || [])];
  const usedItems = [];
  const fromInv = [];
  const fromPantry = [];
  for (const raw of materials) {
    const target = itemName(raw);
    const invIdx = nextInventory.findIndex((it) => itemName(it) === target);
    if (invIdx >= 0) {
      const [picked] = nextInventory.splice(invIdx, 1);
      usedItems.push(picked);
      fromInv.push(picked);
      continue;
    }
    const pantryIdx = nextPantry.findIndex((it) => itemName(it) === target);
    if (pantryIdx >= 0) {
      const [picked] = nextPantry.splice(pantryIdx, 1);
      const effective = unshelve ? unshelveItem(picked, day) : picked;
      usedItems.push(effective);
      fromPantry.push(effective);
      continue;
    }
    return { ok: false, missing: target || raw, nextInventory, nextPantry, usedItems, fromInv, fromPantry };
  }
  return { ok: true, nextInventory, nextPantry, usedItems, fromInv, fromPantry };
}

/** 将扣减后的库房写回 localStorage（仅在开火落账 apply 阶段调用）。 */
export function saveKitchenPantry(pantry, nextItems, day = 0) {
  if (!pantry || !pantry.key || !Array.isArray(nextItems)) return false;
  if (pantry.kind === "home") {
    try {
      saveChest(pantry.key, nextItems);
      return true;
    } catch {
      return false;
    }
  }
  const storage = storageOf();
  if (!storage) return false;
  try {
    const normalizedDay = Number.isFinite(day) ? Math.floor(day) : 0;
    storage.setItem(`${PANTRY_PREFIX}${pantry.key}`, JSON.stringify({ day: normalizedDay, items: nextItems }));
    return true;
  } catch {
    return false;
  }
}
