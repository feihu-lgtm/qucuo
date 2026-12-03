// 三大黑市机制（WO-27E，设计稿 §6.2-6.5）：纯函数裁决，落账真理在此。
// 议价/子夜孤品/盲包/破碗消灾/百衲换皮——UI 与打字共用，叙事先行由 hooks 层接线。
import { seededRand } from "../../utils/seededRandom.js";
import { QUCUO_SHOPS } from "../../domain/data/shops/shopCatalog.js";
import { BM_TOKEN_ITEM, BM_VIP_FLAG } from "../../domain/data/shops/shopCatalogBlackMarket.js";
import { factionRepOf, applyFactionRep } from "../../domain/rules/economy/factionRep.js";
import { adjustTension } from "../../domain/rules/conflict/tension.js";
import { makeBuffFlag } from "../../utils/buffSystem.js";
import { CATALOG_INDEX, makeCatalogItem } from "../../domain/data/items/catalog.js";
import { getBuildingIdForInnerRoom } from "../../domain/rules/map/innerMap.js";
import { priceForQuality } from "../../domain/rules/economy/equipment.js";

// 建筑 → 黑市店号（协调者核①：服务必须真的站在对应黑市房里，不信 UI payload 的 shopKey）
export const BM_BUILDING_TO_SHOP = {
  blackmarket_tiandu_uya: "渡鸦暗市",
  blackmarket_jinguan_guideng: "桥洞鬼灯市",
  blackmarket_gaibang_grand: "九袋鬼墟",
  blackmarket_gaibang_services: "摸骨换皮寮",
};
export function blackMarketShopAt(state) {
  // 内层移动只写 innerRoomName 不写 room.buildingId——与 intakeTurn 同口径重建：
  // 在内层按 innerRoomName 反查所属建筑，外层才信 room.buildingId。
  const buildingId = state?.innerRoomName
    ? getBuildingIdForInnerRoom(state?.room?.name, state.innerRoomName)
    : state?.room?.buildingId;
  return BM_BUILDING_TO_SHOP[buildingId] || null;
}

const dayOf = (time) => Math.floor((time || 0) / 24);
const hourOf = (time) => ((Math.floor(time || 0) % 24) + 24) % 24;

// ── 议价三档互斥（§6.2.1 if/else if/else 严格优先级）──
// 返回 { mul, badge }——第一档：信物/贵宾旗/灰道恶名 karma<=-10 → ×0.85；
// 第二档：无担保且正道清名 karma>=50 → ×1.20；其余 ×1.00。
export function quoteBlackMarketPrice(state, shopKey, basePrice) {
  const karma = state.dao?.karma ?? state.varTree?.世界?.karma ?? 0;
  const inv = state.inv || [];
  const flags = state.flags || [];
  const hasItem = (n) => inv.some((i) => (typeof i === "string" ? i : i?.name) === n);
  const token = BM_TOKEN_ITEM[shopKey];
  const vipFlag = BM_VIP_FLAG[shopKey];
  const vipDone = vipFlag && (flags.includes(vipFlag) || state.questProgress?.[vipFlag]?.completed);
  let mul = 1.0, badge = null;
  if ((token && hasItem(token)) || vipDone || karma <= -10) {
    mul = 0.85; badge = "〔信物引荐/灰道熟客 -15%〕";
  } else if (karma >= 50) {
    mul = 1.20; badge = "〔正道清名·暗市戒备 +20%〕";
  }
  return { price: Math.max(1, Math.round(basePrice * mul)), mul, badge };
}

// ── 子夜鬼灯孤品开关（§6.2.3）：hour>=18 或 <6 开柜 ──
export function isNightContrabandOpen(time) {
  const hour = hourOf(time);
  return hour >= 18 || hour < 6;
}

// ── 货架透镜（§6.2.3/6.2.5）：nightOnly 白昼置 notForSale；价格过议价档 ──
export function blackMarketLens(state, shopKey) {
  const shop = QUCUO_SHOPS[shopKey];
  if (!shop) return null;
  const nightOpen = isNightContrabandOpen(state.time);
  const items = (shop.items || []).map((cfg) => {
    const base = cfg.price ?? priceForQuality(cfg.category, cfg.quality)?.buyPrice ?? 0;
    const q = quoteBlackMarketPrice(state, shopKey, base);
    const nightLocked = cfg.nightOnly === true && !nightOpen;
    return {
      ...cfg,
      price: q.price,
      priceBadge: q.badge,
      notForSale: nightLocked || cfg.notForSale === true,
      nightHint: nightLocked ? "鬼灯未燃·入夜开柜" : null,
    };
  });
  return { items, sellCoef: shop.sellCoef ?? 1.0, bundle: shop.bundle || null };
}

// ── 每日三只摸骨盲包（§6.2.4）： seededRand(day, shopKey+":bundle") 3 只；
// varTree.世界.黑市盲包[shopKey] 记当日已拆索引，换日清零。──
export function dailyBundles(state, shopKey) {
  const shop = QUCUO_SHOPS[shopKey];
  if (!shop?.bundle) return [];
  const day = dayOf(state.time);
  const rng = seededRand(day, `${shopKey}:bundle`);
  return [0, 1, 2].map((idx) => ({
    idx, day,
    seed: rng(),
    name: shop.bundle.name,
    price: shop.bundle.price,
  }));
}

export function bundleOpenedIndexes(state, shopKey) {
  const day = dayOf(state.time);
  const rec = state.varTree?.世界?.黑市盲包?.[shopKey];
  if (!rec || rec.day !== day) return [];
  return rec.opened || [];
}

// ── 拆包裁决（纯函数，不落账——返回 changes 供 settle）──
// useToken=true 需背包有黑市压胜铜筹：半价且必出紫橙；3% 乌龙自动补发 1 枚铜筹兜底。
export function openMysteryBundle(state, shopKey, idx, { useToken = false } = {}) {
  const atShop = blackMarketShopAt(state);
  if (!atShop || atShop !== shopKey) return { ok: false, reason: "wrong_room" };
  const shop = QUCUO_SHOPS[shopKey];
  if (!shop?.bundle) return { ok: false, reason: "no_bundle" };
  const opened = bundleOpenedIndexes(state, shopKey);
  if (opened.includes(idx)) return { ok: false, reason: "already_opened" };
  const bundles = dailyBundles(state, shopKey);
  const b = bundles[idx];
  if (!b) return { ok: false, reason: "bad_index" };
  const inv = state.inv || [];
  const hasItem = (n) => inv.some((i) => (typeof i === "string" ? i : i?.name) === n);
  if (useToken && !hasItem("黑市压胜铜筹")) return { ok: false, reason: "no_token" };
  const price = useToken ? Math.floor(b.price / 2) : b.price;
  const money = state.char?.money ?? 0;
  if (money < price) return { ok: false, reason: "money_short", price };
  // 档位 roll：token 必出紫/橙（重归一化）
  const rng = seededRand(dayOf(state.time), `${shopKey}:bundle:${idx}:roll`);
  const w = { ...shop.bundle.weights };
  if (useToken) { delete w.绿; delete w.蓝; delete w.乌龙; }
  const total = Object.values(w).reduce((a, x) => a + x, 0);
  let roll = rng() * total, tier = "乌龙";
  for (const [k, v] of Object.entries(w)) { roll -= v; if (roll <= 0) { tier = k; break; } }
  // 奖池：同店货单中对应品质的非孤品货；该品质空池时放宽到全部非孤品货
  // （铜筹必出紫橙而店内橙品全是子夜孤品时，曾收钱不发货），再空按乌龙兜底补铜筹。
  let effTier = tier;
  let pool = (shop.items || []).filter((i) => i.quality === effTier && !i.nightOnly);
  if (effTier !== "乌龙" && pool.length === 0) {
    // 铜筹必出紫橙是承诺——fallback 不得降进绿蓝（否则铜筹白搭）；
    // 非铜筹空池才放宽到全部非孤品货。
    pool = useToken
      ? (shop.items || []).filter((i) => (i.quality === "紫" || i.quality === "橙") && !i.nightOnly)
      : (shop.items || []).filter((i) => !i.nightOnly);
  }
  if (effTier !== "乌龙" && pool.length === 0) effTier = "乌龙";
  const prize = effTier === "乌龙" || pool.length === 0 ? null
    : pool[Math.floor(rng() * pool.length) % pool.length].name;
  // 铜筹只扣一枚（协调者核②：filter 全删曾把 N 枚全抹掉）
  let inv2 = inv;
  if (useToken) {
    const tIdx = inv.findIndex((i) => (typeof i === "string" ? i : i?.name) === "黑市压胜铜筹");
    inv2 = tIdx === -1 ? inv : [...inv.slice(0, tIdx), ...inv.slice(tIdx + 1)];
  }
  const grants = [];
  if (prize) grants.push(prize);
  if (effTier === "乌龙") grants.push("黑市压胜铜筹"); // 防非酋兜底
  const day = dayOf(state.time);
  const rec = { day, opened: [...opened, idx] };
  return {
    ok: true, price, tier: effTier, prize, tokenUsed: useToken,
    changes: {
      char: { ...(state.char || {}), money: money - price },
      inv: [...inv2, ...grants.map((name) => {
        const entry = CATALOG_INDEX[name];
        return entry ? { ...makeCatalogItem(entry), id: `${name}_bm_${day}_${idx}` } : { name };
      })],
      varTree: {
        ...(state.varTree || {}),
        世界: { ...(state.varTree?.世界 || {}), 黑市盲包: { ...(state.varTree?.世界?.黑市盲包 || {}), [shopKey]: rec } },
      },
    },
  };
}

// ── 破碗消灾（§6.5，120 两）：-59<=rep<=-10 的交恶势力拉回 -5，ripple:false，
// 涉该势力的张力对降 15。纯函数返回 changes。──
export const BRIBE_PRICE = 120;
export function washableFactions(state) {
  const reps = state.varTree?.世界?.势力声誉 || {};
  return Object.keys(reps).filter((f) => reps[f] <= -10 && reps[f] >= -59);
}
export function bribeWashFactionRep(state, faction) {
  if (blackMarketShopAt(state) !== "摸骨换皮寮") return { ok: false, reason: "wrong_room" };
  const money = state.char?.money ?? 0;
  if (money < BRIBE_PRICE) return { ok: false, reason: "money_short", price: BRIBE_PRICE };
  const cur = factionRepOf(state.varTree, faction);
  if (!(cur <= -10 && cur >= -59)) return { ok: false, reason: "not_hostile" };
  let varTree = applyFactionRep(state.varTree || {}, { [faction]: -5 - cur }, { step: Infinity, ripple: false });
  // 张力：涉本势力的对子各降 15（floor 0）
  const tension = { ...(varTree.世界?.tension || {}) };
  for (const key of Object.keys(tension)) {
    // 精确匹配两方（子串 includes 曾在势力名互为子串时误伤别的对子）
    const sides = key.split("|");
    if (sides.includes(faction)) tension[key] = Math.max(0, (tension[key] || 0) - 15);
  }
  varTree = { ...varTree, 世界: { ...(varTree.世界 || {}), tension } };
  return {
    ok: true, price: BRIBE_PRICE, faction, before: cur, after: -5,
    changes: { char: { ...(state.char || {}), money: money - BRIBE_PRICE }, varTree },
  };
}

// ── 百衲换皮（§6.5，60 两，time+2）：清 pursuitInnerRoom 追踪锁，
// 挂具名 buff 百衲易容（智谋+2 身法+1，96 回合）──
export const DISGUISE_PRICE = 60;
export function disguiseResetPursuit(state) {
  if (blackMarketShopAt(state) !== "摸骨换皮寮") return { ok: false, reason: "wrong_room" };
  const money = state.char?.money ?? 0;
  if (money < DISGUISE_PRICE) return { ok: false, reason: "money_short", price: DISGUISE_PRICE };
  const time = state.time ?? 0;
  const flags = [...(state.flags || [])];
  const buffFlag = makeBuffFlag("智谋", 2, time, 96);
  const buffFlag2 = makeBuffFlag("身法", 1, time, 96);
  if (!flags.includes(buffFlag)) flags.push(buffFlag);
  if (!flags.includes(buffFlag2)) flags.push(buffFlag2);
  return {
    ok: true, price: DISGUISE_PRICE,
    changes: {
      char: { ...(state.char || {}), money: money - DISGUISE_PRICE, pursuitInnerRoom: null },
      time: time + 2,
      flags,
    },
  };
}
