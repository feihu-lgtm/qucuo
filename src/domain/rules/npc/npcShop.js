// SHOP-1 NPC 货架统一：每个 NPC 都有「今日货」，按身份（称号/简介/所在铺面）+ 游戏日种子刷新。
//
// 今日货的来源（合并去重，同名取一条）：
//   ① 身份货：按身份关键词定店型（粮食铺/铁铺/药堂/成衣皮货/金玉/香料/当铺古玩），
//      从 ITEM_DISTRIBUTION 里取本地区对味的货，按档位品阶权重抽样；
//   ② 店里陈列：OC 冒险者的 shop.goods、与 NPC 同名的店档（如杂货商人）——原先只陈列不卖，现在一并上架；
//   ③ 招牌货：掌柜类 NPC 随身的杂物（老孙的鱼汤面、糌粑）当招牌，天天有货。
// 库存：每样按品阶给份数，每个游戏日补满；当日已售份数记在 npcState[key].stock。
// 纯函数：不碰 store / UI / AI，日序号由调用方按 CAL-1 历法给（calendarOf(time).day）。

import { ITEM_DISTRIBUTION } from "../../data/items/distribution.js";
import { TIER_PROFILE, regionOf } from "../../data/items/regionMap.js";
import { CATALOG_INDEX, makeNamedItem } from "../../data/items/catalog.js";
import { buildOcShopInventory, rollShopStock } from "../../data/shops/qucuoShops.js";
import { seededRand, weightedSample } from "../../../utils/seededRandom.js";
import { normalizeCarryEntry } from "./npcCarry.js";
import { carryBasePrice, priceModFor } from "./npcTradeFlow.js";
import { COOKWARE } from "../economy/cooking.js";
import { POUCH_ORIGIN_GOODS } from "../economy/pouch.js";

// 身份→店型。按顺序取第一条命中；merchant=true 的是正经做买卖的（货多、带招牌货）。
const ROLE_RULES = [
  { re: /饭馆|酒肆|酒馆|面馆|茶馆|厨|灶|掌勺/, types: ["粮食铺"], merchant: true },
  { re: /铁匠|铁铺|锻|兵器|铸|掌炉/, types: ["铁铺"], merchant: true },
  { re: /药|医|郎中|大夫|蛊/, types: ["药堂"], merchant: true },
  { re: /当铺|古玩|收旧货/, types: ["当铺古玩"], merchant: true },
  { re: /玉器|珠宝|首饰|金铺|银楼/, types: ["金玉", "当铺古玩"], merchant: true },
  { re: /裁缝|成衣|绣|织|皮货/, types: ["成衣皮货"], merchant: true },
  { re: /黑市|掮客|暗市/, types: ["当铺古玩", "粮食铺"], merchant: true },
  { re: /掌柜|商号|商人|货郎|小贩|摊|行商|老板|买卖|马帮|采买|司库|当家/, types: ["粮食铺", "当铺古玩", "成衣皮货"], merchant: true },
  { re: /猎户|猎人|牧/, types: ["成衣皮货", "粮食铺"], merchant: false },
  { re: /僧|喇嘛|庙|寺|道士|道长|香客/, types: ["香料", "药堂"], merchant: false },
  { re: /镖|侠|剑|刀|武|护卫|兵|将|士/, types: ["铁铺", "药堂"], merchant: false },
];
const DEFAULT_ROLE = { types: ["粮食铺", "药堂"], merchant: false };

// 品阶→当日份数。招牌货翻倍。
const QTY_BY_QUALITY = { 白: 5, 绿: 3, 蓝: 2, 紫: 1, 橙: 1, 红: 1 };
const qtyFor = (quality, signature = false) => (QTY_BY_QUALITY[quality] ?? 1) * (signature ? 2 : 1);

export function npcShopRole(npc) {
  const text = [npc?.title, npc?.brief, npc?.innerRoom, npc?.archetypeLabel].filter(Boolean).join(" ");
  return ROLE_RULES.find((rule) => rule.re.test(text)) || DEFAULT_ROLE;
}

// COOK-1 产地锅：锅具谱 sellAt 登记的据点，铁铺身份的人上铁铺那几口，掌柜货郎这类杂货身份上杂货那几口。
// 产地锁死在据点一级（ITEM_DISTRIBUTION 只分到地域池，表达不了「雅江才有蒸笼」），所以单走这条。
export function cookwareShopKind(npc) {
  const role = npcShopRole(npc);
  if (!role.merchant) return null;
  if (role.types.includes("铁铺")) return "铁铺";
  return role.types.includes("粮食铺") || role.types.includes("当铺古玩") ? "杂货" : null;
}

export function cookwareStockAt(district, kind) {
  if (!district || !kind) return [];
  return COOKWARE.filter((c) => (c.sellAt || []).some((s) => s.district === district && s.shop === kind));
}

// 产地货：锅具谱之外，COOK-2 的背篓也只在产地上架。返回物名列表。
export function originGoodsAt(district, kind) {
  if (!district || !kind) return [];
  return [
    ...cookwareStockAt(district, kind).map((c) => c.name),
    ...POUCH_ORIGIN_GOODS.filter((g) => g.district === district && g.shop === kind).map((g) => g.name),
  ];
}

const tierOf = (npc) => {
  const cap = npc?.levelCap ?? 1;
  return cap >= 4 ? "高" : cap >= 2 ? "中" : "低";
};

// 身份货：本地区 ∩ 店型的候选按档位品阶权重抽 n 件；本地候选不够再放开地区补齐。
// taken 是已上架的货名（招牌货/陈列），先排除再抽，免得同名去重后件数不足。
function identityGoods(npc, { region, rng, count, taken = new Set() }) {
  const { types } = npcShopRole(npc);
  const weights = TIER_PROFILE[tierOf(npc)] || TIER_PROFILE.中;
  const pick = (localOnly, exclude, n) => {
    const pool = Object.entries(ITEM_DISTRIBUTION)
      .filter(([name, tag]) => CATALOG_INDEX[name] && !CATALOG_INDEX[name].noShopRandom && !exclude.has(name)
        && tag.shopTypes.some((t) => types.includes(t))
        && (!localOnly || tag.regions.includes(region)))
      .map(([name]) => ({ name, w: weights[CATALOG_INDEX[name].quality] ?? 0 }));
    return weightedSample(pool, "w", n, rng).map((x) => x.name);
  };
  const local = pick(true, taken, count);
  return local.length >= count ? local : [...local, ...pick(false, new Set([...taken, ...local]), count - local.length)];
}

/**
 * 今日货（未扣当日已售）：[{ name, quality, category, basePrice, qty, signature, item }]。
 * item 是可直接进背包的实例模板（catalog 真货走 makeNamedItem，编外货按随身条目归一）。
 */
export function npcDailyStock(npc, { district = "", day = 0 } = {}) {
  if (!npc?.name || npc.companion) return [];
  const role = npcShopRole(npc);
  const key = npc.id ?? npc.name;
  const rng = seededRand(day, `shop:${key}`);
  const out = new Map();
  const add = (item, { signature = false } = {}) => {
    if (!item?.name || out.has(item.name)) return;
    out.set(item.name, {
      name: item.name, quality: item.quality || "白", category: item.category,
      basePrice: carryBasePrice(item) || item.buyPrice || 1,
      qty: qtyFor(item.quality, signature), signature, item,
    });
  };
  // ③ 招牌货：掌柜类随身杂物
  if (role.merchant) {
    for (const raw of npc.carriedItems || npc.carry || []) {
      const entry = normalizeCarryEntry(npc, raw);
      if (entry.slot === "bag" && entry.sellable !== false && !raw?.stolen && !raw?.dropped) add(entry, { signature: true });
    }
  }
  // ② 店里陈列：OC 货单 / 同名店档
  const display = buildOcShopInventory(npc.name) || rollShopStock(npc.name, day * 24);
  for (const item of display?.items || []) add(item);
  // ④ 产地货（COOK-1 锅具、COOK-2 背篓）：本据点出产、本铺型对口，天天有货
  for (const goodName of originGoodsAt(district, cookwareShopKind(npc))) add(makeNamedItem(goodName));
  // ① 身份货：掌柜 5~8 件，其余人 2~3 件
  const count = role.merchant ? 5 + Math.floor(rng() * 4) : 2 + Math.floor(rng() * 2);
  for (const name of identityGoods(npc, { region: regionOf(district), rng, count, taken: new Set(out.keys()) })) add(makeNamedItem(name));
  return [...out.values()];
}

// 当日已售份数（跨日自动清零）。
export function stockSoldToday(npcState, npc, day) {
  const rec = npcState?.[npc?.id ?? npc?.name]?.stock;
  return rec && rec.day === day ? rec.sold || {} : {};
}

// 记一笔当日售出：返回 npcState 的新值（不可变）。
export function recordStockSale(npcState, npc, day, name, count = 1) {
  const key = npc?.id ?? npc?.name;
  const prev = npcState?.[key] || {};
  const sold = prev.stock?.day === day ? { ...(prev.stock.sold || {}) } : {};
  sold[name] = (sold[name] || 0) + count;
  return { ...(npcState || {}), [key]: { ...prev, stock: { day, sold } } };
}

/**
 * 货架上的今日货（扣掉当日已售，售罄下架），价格是终价：
 * 局势物价倍率 → 智谋折扣 → 势力声望系数，与交易界面实付同一口径。
 */
export function npcStockShelf(npc, { npcState, district, day, priceMod = null, wit = 5, repCoef = 1, discount }) {
  const sold = stockSoldToday(npcState, npc, day);
  return npcDailyStock(npc, { district, day })
    .map((s) => {
      const modded = Math.max(1, Math.round(s.basePrice * priceModFor(s.item, priceMod)));
      const price = Math.max(1, Math.ceil((discount ? discount(modded, wit) : modded) * repCoef));
      return { ...s.item, name: s.name, buyPrice: price, fixedPrice: true, stock: true, signature: s.signature, qty: s.qty - (sold[s.name] || 0) };
    })
    .filter((s) => s.qty > 0);
}

// ── 口述买东西 ──────────────────────────────────────────────────────────
const NUM = { 一: 1, 两: 2, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, 半: 1 };
const UNIT = "个碗份斤两壶盘块包瓶件把袋串张根只杯坛枚副条";
const BUY_RE = new RegExp(`(?:买|要|来|拿|称|打|捎|给我)(?:上|下)?([一两二三四五六七八九十半\\d]+)?[${UNIT}]?([\\u4e00-\\u9fa5（）()]{1,20})`);
const TAIL_RE = /(?:吧|呢|啊|呀|啦|了|来|过来|给我|尝尝|吃|喝|用|看看|么|吗)+$/;
const VAGUE = /^(东西|货|点东西|点什么|什么|啥|好东西|些东西)$/;

// 从原话里抽「要买什么、几份」；说不出具体东西（只说买东西/看看货）返回 null。
export function parseBuyRequest(text) {
  // 「给我来两壶」「给我买碗」：给我后面还跟着买的动词时，以后面那个动词为准
  const m = String(text || "").replace(/[，。！？、,.!?\s]/g, " ").replace(/给我(?=[买要来拿称打捎])/g, "").match(BUY_RE);
  if (!m) return null;
  const want = (m[2] || "").replace(/^[的点些]/, "").replace(TAIL_RE, "").trim();
  if (!want || VAGUE.test(want)) return null;
  const n = m[1] ? (Number(m[1]) || NUM[m[1]] || 1) : 1;
  return { want, qty: Math.max(1, Math.min(10, n)) };
}

// 口语品类词→货名关键字（「买面」兜底给面条，「买酒」给酒）。
const CATEGORY_WORDS = {
  面: ["面"], 面条: ["面"], 饭: ["饭", "糌粑", "粥"], 饼: ["饼", "糕", "馍"], 包子: ["包子", "馍"],
  酒: ["酒"], 茶: ["茶"], 汤: ["汤"], 肉: ["肉", "腊", "脯"], 糖: ["糖", "蜜"],
  干粮: ["干粮", "糌粑", "饼", "肉干"], 吃的: ["面", "饭", "饼", "糌粑", "肉", "干粮", "糕"],
  药: ["药", "膏", "丹", "散", "丸"], 伤药: ["药", "膏", "散"],
};

const WANT_RECIPE_RE = /配方|食谱|菜谱/;
const RECIPE_SUFFIX_RE = /(?:配方|食谱|菜谱)+$/;
const isRecipeScrollEntry = (s) => !!(
  s?.recipeName
  || (Array.isArray(s?.tags) && s.tags.includes("食谱"))
  || RECIPE_SUFFIX_RE.test(s?.name || "")
);
const recipeDishName = (s) => s?.recipeName || (s?.name || "").replace(RECIPE_SUFFIX_RE, "");

function matchShelf(shelf, want) {
  const exact = shelf.filter((s) => s.name === want);
  if (exact.length) return exact;
  if (WANT_RECIPE_RE.test(want)) {
    const recipes = shelf.filter(isRecipeScrollEntry);
    const stem = want.replace(RECIPE_SUFFIX_RE, "").trim();
    if (!stem) return recipes;
    const dishExact = recipes.filter((s) => recipeDishName(s) === stem);
    if (dishExact.length) return dishExact;
    return recipes.filter((s) => {
      const dish = recipeDishName(s);
      return dish && (dish.includes(stem) || stem.includes(dish));
    });
  }
  const pool = shelf.filter((s) => !isRecipeScrollEntry(s));
  const contains = pool.filter((s) => s.name.includes(want) || want.includes(s.name));
  if (contains.length) return contains;
  const keys = CATEGORY_WORDS[want] || Object.entries(CATEGORY_WORDS).find(([k]) => want.endsWith(k))?.[1];
  return keys ? pool.filter((s) => keys.some((k) => s.name.includes(k))) : [];
}

const summarize = (shelf, n = 4) => [...shelf].sort((a, b) => a.buyPrice - b.buyPrice).slice(0, n)
  .map((s) => `${s.name}（${s.buyPrice}两，余${s.qty}）`).join("、");

/**
 * 口述买东西的裁决（纯函数）：
 *   deal     货架有、钱够 → 买 count 份（库存不够就有几份买几份）；
 *   noMoney  货架有、钱不够；
 *   notFound 说了要什么但货架没有；
 *   browse   没说具体要什么（只是问价看货）。
 * shelf 传货架全量（随身之物 + 今日货），条目需带 buyPrice/qty（随身之物 qty 视为 1）。
 */
export function planVerbalPurchase(shelf, text, money = 0) {
  const priced = (shelf || []).filter((s) => s?.name && s.buyPrice != null && !s.notForSale);
  const summary = summarize(priced);
  const req = parseBuyRequest(text);
  if (!req) return { status: "browse", summary };
  const hits = matchShelf(priced, req.want).sort((a, b) => (b.signature ? 1 : 0) - (a.signature ? 1 : 0) || a.buyPrice - b.buyPrice);
  if (!hits.length) return { status: "notFound", want: req.want, summary };
  const item = hits.find((h) => (h.qty ?? 1) > 0 && h.buyPrice <= money) || hits[0];
  const count = Math.min(req.qty, item.qty ?? 1, Math.floor(money / item.buyPrice));
  if (count < 1) return { status: "noMoney", want: req.want, item, unitPrice: item.buyPrice, summary };
  return { status: "deal", want: req.want, item, count, asked: req.qty, unitPrice: item.buyPrice, total: item.buyPrice * count, summary };
}

// 给说书人的交易回执（价钱只能用货架实价）。
export function purchaseReceipt(npcName, plan) {
  const prices = plan?.summary ? `货架实有：${plan.summary}` : "货架上没什么可卖的";
  if (!plan) return `你向${npcName}开口问价——系统已受理交互意向，正文只写问价与看货，不得写已成交。`;
  if (plan.status === "deal") {
    const short = plan.count < plan.asked ? `（只剩${plan.count}份）` : "";
    return `你向${npcName}买下「${plan.item.name}」×${plan.count}${short}，系统已成交，付银${plan.total}两——正文照此写成交，价钱只能写${plan.total}两。`;
  }
  if (plan.status === "noMoney") return `你想向${npcName}买「${plan.item.name}」，要${plan.unitPrice}两，银两不够，未成交——正文写没买成，价钱只能写${plan.unitPrice}两。`;
  if (plan.status === "notFound") return `${npcName}这里没有「${plan.want}」，未成交——正文让对方如实说没有，可以顺口推荐货架上的东西；${prices}，提到价钱只能用这些数。`;
  return `你向${npcName}开口问价看货——系统已受理，正文只写问价与看货，不得写已成交；${prices}，提到价钱只能用这些数。`;
}
