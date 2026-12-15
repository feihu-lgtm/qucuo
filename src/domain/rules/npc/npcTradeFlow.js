// ── NPC 随身交易·定价与结算（设计稿 §2/§3）──
// 货架=对方 carriedItems 归一化后按 slot 分区；系统裁决价格与归属，AI 只写话术。
// 本文件只做纯函数判定：报价、收购系数、买卖落账结果，不写任何 store——
// 由 features/面板层把结果落到 char/inv/room.npcs/npcState。
import { CATALOG_INDEX } from "../../data/items/catalog.js";
import { ITEM_CATEGORY } from "../economy/equipment.js";
import { normalizeCarryEntry } from "./npcCarry.js";
import { applyNpcTradeDelta, itemKey } from "./npcTrade.js";
import { isPeddlerNpc } from "./dailyShop.js";

/** 好感度读取口：varTree.角色[名].好感度（npcAwareness 种初值那套）。 */
export function affectionOf(varTree, npcName) {
  return varTree?.角色?.[npcName]?.好感度 ?? 0;
}

// 收购系数（§2.3）：元朵朵冤种溢价 2.5；奸商型 0.7；普通 1.0；
// 好感 ≥80 再 +0.3。奸商名单走 tradeStyle 关键词——OC 数据层的口径。
const SELL_COEF_SPECIAL = { 元朵朵: 2.5 };
// 前置否定或敌对语境（"从不漫天要价"、"对奸商拔刀相向"）是夸他公道，不算。
const GOUGER_KEYWORDS = ["雁过拔毛", "漫天要价", "奸商", "坑人", "忽悠"];
const GOUGER_NEG_RE = /[不无非莫未绝少毋敌恨杀砍打对憎]/;
function isPriceGouger(npc) {
  const text = `${npc?.tradeStyle || ""} ${npc?.brief || ""}`;
  return GOUGER_KEYWORDS.some(kw => {
    for (let i = text.indexOf(kw); i >= 0; i = text.indexOf(kw, i + 1)) {
      if (!GOUGER_NEG_RE.test(text.slice(Math.max(0, i - 2), i))) return true;
    }
    return false;
  });
}
export function affectionBuyDiscount(affection = 0) {
  if (affection >= 95) return 0.6;
  if (affection >= 80) return 0.7;
  if (affection >= 60) return 0.8;
  if (affection >= 30) return 0.9;
  return 1.0;
}

export function tradeDiscountSummary({ affection = 0, isCompanion = false } = {}) {
  const parts = [];
  if (isCompanion) parts.push("队友 8 折");
  const affDisc = affectionBuyDiscount(affection);
  if (affDisc < 1) parts.push(`好感 ${Math.round(affDisc * 10)} 折`);
  return parts.join(" · ");
}

export function sellCoefOf(npc, affection = 0, { isCompanion = false } = {}) {
  // WO-27D：游走小贩按原价 70% 现金收赃（sellPrice 本是买价一半，×1.4 即 0.7×买价），
  // 且收赃不问来路——武器毒药照收（违禁品收赃豁免），每笔脏钱附 dao.karma -1（见 sellToNpcCarry）。
  const base = isPeddlerNpc(npc) ? 1.4
    : SELL_COEF_SPECIAL[npc?.name]
    ?? (isPriceGouger(npc) ? 0.7 : 1.0);
  const affBonus = affection >= 95 ? 0.45 : affection >= 80 ? 0.3 : affection >= 60 ? 0.15 : 0;
  return base + affBonus + (isCompanion ? 0.2 : 0);
}

/** 条目的底价：carry 显式有限非负 price > 条目自带 buyPrice > catalog 词条价。 */
export function carryBasePrice(entry) {
  for (const v of [entry?.price, entry?.buyPrice, CATALOG_INDEX[entry?.name]?.buyPrice]) {
    if (Number.isFinite(v) && v >= 0) return v;
  }
  return 0;
}

/**
 * 买入报价（§2.2 + 工单口径；SHOP-1 起包裹里除挂载外一律能买）：
 * - mount 挂载 → 只展示不可买（随从/坐骑不是货）；
 * - cherish ≥80（挚爱）→ 好感 ≥60「割爱」2 倍价；好感不足「天价」5 倍；
 * - sellable=false（信物/秘籍）→「压箱底」4 倍价；
 * - cherish 50-79（中钟爱）→ 3 倍价；
 * - 其余 → 底价。
 * @returns {{mode:"normal"|"cherish"|"geai"|"beloved"|"notForSale"|"mount", price:number|null}}
 */
// WO-25H 活世界物价倍率的品类归口（角色随身货与建筑商铺共用一套口径）：具体品类优先，缺省落 all 兜底；
// 钳制已在投影层做过。局势卡品类键是 medicine/food/incense/all，货目 category 是 weapon/armor/accessory/misc
// ——消耗品按效果归口：回血药归 medicine、其余入口吃食归 food，皆不中落 all。
export function priceModFor(entry, priceMod) {
  if (!priceMod) return 1;
  const cat = entry?.category;
  if (cat && priceMod[cat] != null) return priceMod[cat];
  if (entry?.consumable?.hpRestore && priceMod.medicine != null) return priceMod.medicine;
  if (entry?.consumable && priceMod.food != null) return priceMod.food;
  return priceMod.all ?? 1;
}

/** 银两半两进一四舍五入：修正 IEEE-754 浮点误差（如 50*1.15=57.49999999999999 → 58）。 */
function roundSilver(val) {
  return Math.round(val + 1e-9);
}

export function quoteBuy(entry, affection = 0, priceMod = null, { isCompanion = false } = {}) {
  // 三锁神器（noShop/uniqueArtifact 名录旗）随身货架一样不卖——与商店/掉落/礼物池同口径，
  // 防卷册/双栖神兵经买入旁路复制（LORE-1 Review 修）。
  const catEntry = CATALOG_INDEX[entry?.name];
  if (catEntry?.noShop || catEntry?.uniqueArtifact || entry?.noShop || entry?.uniqueArtifact || entry?.scrollId) {
    return { mode: "notForSale", price: null };
  }
  const cherish = entry?.cherish ?? 0;
  const base = carryBasePrice(entry);
  const mod = priceModFor(entry, priceMod);
  const combinedDisc = Math.max(0.4, affectionBuyDiscount(affection) * (isCompanion ? 0.8 : 1));
  // 回购下限：只对玩家卖回货架、带 buybackFloor 的回购件托底，绝不用 sellCoefOf 抬高 NPC 原生货价。
  const buybackFloor = Number.isFinite(entry?.buybackFloor) && entry.buybackFloor > 0
    ? entry.buybackFloor
    : 0;
  const priced = (tierMult, allowZero = false) => {
    if (allowZero && !(base > 0) && !(buybackFloor > 0)) return 0;
    const raw = roundSilver(base * tierMult * mod * combinedDisc);
    const floor = roundSilver(base * mod * 0.4);
    return Math.max(1, floor, raw, buybackFloor);
  };
  if (entry?.slot === "mount") return { mode: "mount", price: null };
  if (cherish >= 80) {
    if (affection >= 60) return { mode: "geai", price: priced(2) };
    return { mode: "beloved", price: priced(5) };
  }
  if (entry?.sellable === false) return { mode: "notForSale", price: priced(4) };
  if (cherish >= 50) return { mode: "cherish", price: priced(3) };
  return { mode: "normal", price: priced(1, true) };
}

/** 卖出报价：玩家行囊件的 sellPrice × sellCoef，取整；0 价为不收，且不超过同条件买入价防套利。 */
export function quoteSell(npc, item, affection = 0, { isCompanion = false, priceMod = null } = {}) {
  const base = item?.sellPrice ?? 0;
  if (!(base > 0)) return 0;
  const raw = Math.max(1, roundSilver(base * sellCoefOf(npc, affection, { isCompanion })));
  const itemBuyBase = carryBasePrice(item);
  if (itemBuyBase > 0) {
    const buyCap = quoteBuy(
      { ...item, price: itemBuyBase, slot: "bag", sellable: true, cherish: 0, buybackFloor: 0 },
      affection, priceMod, { isCompanion },
    ).price;
    if (buyCap != null && buyCap > 0) return Math.min(raw, buyCap);
  }
  return raw;
}

/**
 * 货架换源（§2.1）：carriedItems → normalizeCarryEntry → 三档分区。
 * 已记归宿的（stolen/dropped）不上架；每件附报价与可买标记。
 */
export function buildCarryShelf(npc, affection = 0, priceMod = null, { isCompanion = false } = {}) {
  const sections = { equipment: [], bag: [], mount: [] };
  for (const raw of npc?.carriedItems || []) {
    if (raw?.stolen || raw?.dropped) continue;
    const entry = normalizeCarryEntry(npc, raw);
    const quote = quoteBuy(entry, affection, priceMod, { isCompanion });
    const buyable = quote.price != null;
    const shelfEntry = {
      ...entry,
      buyPrice: quote.price,
      // 成交价已是钟爱/割爱曲线算出的终价，UI 不再叠智谋折/声望折
      fixedPrice: true,
      notForSale: !buyable,
      quoteMode: quote.mode,
    };
    if (sections[entry.slot]) sections[entry.slot].push(shelfEntry);
  }
  return sections;
}

/** 货架平铺成 items 序列（TradingScreen 现有协议）：装备→行囊→挂载。 */
export function flattenShelf(sections) {
  return [...(sections?.equipment || []), ...(sections?.bag || []), ...(sections?.mount || [])];
}

/**
 * 买入结算（纯函数）：校验 → 返回 {ok, price, entry, nextCarriedItems, tradeDelta, logs}。
 * 同一 itemId 先发生者优先：条目已 stolen/dropped 则货架本就不会出它——
 * 这里再拦一次，防 UI 快照滞后重复点击。
 */
export function buyFromNpcCarry(npc, targetItem, { affection = 0, money = 0, priceMod = null, isCompanion = false } = {}) {
  // 货架条目自带 id，itemKey 精确命中优先；只有调用方没给 id（老档/手写货架）
  // 才退到按 name 匹配——否则同名两件货会买错件。
  const live = (npc?.carriedItems || []).find(i => itemKey(i) === itemKey(targetItem))
    ?? (targetItem?.id ? null
      : (npc?.carriedItems || []).find(i => i?.name === targetItem?.name));
  if (!live) return { ok: false, logs: [{ t: "sys", text: `  「${targetItem?.name || "那件货"}」已经不在 ${npc?.name || "对方"} 身上了。` }] };
  // 三态互斥：归宿已定的（stolen/dropped）无权再被买——同一 itemId 先发生者优先。
  if (live.stolen || live.dropped) return { ok: false, logs: [{ t: "sys", text: `  「${live.name}」已经不在 ${npc?.name || "对方"} 身上了。` }] };
  const entry = normalizeCarryEntry(npc, live);
  // WO-25H：实收价必须与货架展示价同口径——物价倍率一份不少叠进来，
  // 不然加价局买得起却收原价（倒找差价），降价局按高价收还多扣钱。
  const quote = quoteBuy(entry, affection, priceMod, { isCompanion });
  if (quote.mode === "mount") return { ok: false, logs: [{ t: "sys", text: `  ${npc.name}把「${entry.name}」往身后一护——这不算货。` }] };
  if (quote.price == null || !Number.isFinite(quote.price) || quote.price < 0) return { ok: false, logs: [{ t: "sys", text: `  ${npc.name}把「${entry.name}」往怀里一收——这是不出手的东西。` }] };
  if (money < quote.price) return { ok: false, logs: [{ t: "sys", text: `  银两不够——「${entry.name}」要 ${quote.price} 两。` }] };
  const nextCarriedItems = (npc.carriedItems || []).filter(i => itemKey(i) !== itemKey(live));
  const delta = { sold: live };
  // 换装同步链：装备槽的货被买走=对方当场脱下——log 留一笔，外显/prompt
  // 靠 deriveAppearance 读 live carriedItems 自动跟着变。
  const wornOff = entry.slot === "equipment"
    && [ITEM_CATEGORY.WEAPON, ITEM_CATEGORY.ARMOR, ITEM_CATEGORY.ACCESSORY].includes(entry.category)
    ? [{ t: "sys", text: `  ${npc.name}脱下了${entry.name}，换到你手上。` }] : [];
  const logs = [...(quote.mode === "geai"
    ? [{ t: "item", text: `  ${npc.name}攥着「${entry.name}」看了半晌，终是咬牙塞给你——念在情分，${quote.price} 两，算是割爱。` }]
    : quote.mode === "beloved"
      ? [{ t: "item", text: `  ${npc.name}抱着「${entry.name}」犹豫了好一阵，开了个天价：${quote.price} 两，你照数付了。` }]
    : quote.mode === "notForSale"
      ? [{ t: "item", text: `  「${entry.name}」是${npc.name}压箱底的东西，${quote.price} 两才肯松手。` }]
    : quote.mode === "cherish"
      ? [{ t: "item", text: `  ${npc.name}肉疼地掂了掂「${entry.name}」，报了平时三倍的价：${quote.price} 两。` }]
      : [{ t: "item", text: `  你花费${quote.price}两，购得「${entry.name}」。` }]), ...wornOff];
  return { ok: true, price: quote.price, entry, nextCarriedItems, tradeDelta: delta, logs };
}

/**
 * 卖出结算（纯函数）：{ok, price, nextCarriedItems, tradeDelta, logs}。
 * 货入对方 bag 槽、清 stolen/dropped 记位（重入流通）；台账记 bought——
 * 下回可被 steal/drop，闭环成立。
 */
export function sellToNpcCarry(npc, item, { affection = 0, isCompanion = false, priceMod = null } = {}) {
  // 三锁神器拒收：买入即不可回购（quoteBuy 拒售），收下会造「物在对方、账在玩家」死账（LORE-1 Review 修）
  if (item?.scrollId || item?.uniqueArtifact || item?.noShop) {
    return { ok: false, logs: [{ t: "sys", text: `  ${npc?.name || "对方"}连连摆手——这样的东西，谁也不敢收。` }] };
  }
  const price = quoteSell(npc, item, affection, { isCompanion, priceMod });
  if (!(price > 0)) return { ok: false, logs: [{ t: "sys", text: `  ${npc?.name || "对方"}不收「${item?.name || "这个"}」。` }] };
  // 撕掉日更货架标签——进了对方杂账袋就不再受每日 reconcile 上下架约束，
  // 不然玩家今天买回昨天卖给小贩的货，会被当隔夜日更货下架（回购路断）
  const { dailyShop: _shelvedDay, ...itemRest } = item;
  const bagEntry = {
    ...itemRest,
    id: item.id || `${npc.id}_buy_${item.name}`,
    slot: "bag", sellable: true, cherish: 0,
    // 无套利护栏：货架底价取原底价与实付收购价之大者，并标 buybackFloor 锁死回购下限
    price: Math.max(carryBasePrice(item), price),
    buybackFloor: price,
    stolen: false, dropped: false, equipped: false,
  };
  const nextCarriedItems = [...(npc.carriedItems || []), bagEntry];
  const delta = { bought: bagEntry };
  return { ok: true, price, entry: bagEntry, nextCarriedItems, tradeDelta: delta,
    // 小贩收赃不问来路，单笔卖赃 dao.karma -1（调用方落账，纯函数不写状态）
    ...(isPeddlerNpc(npc) ? { karmaDelta: -1 } : {}),
    logs: [{ t: "item", text: `  你卖出「${item.name}」，${npc.name}出 ${price} 两收下。` }] };
}


/**
 * WO-23D0a 购回入包 id 裁决（纯函数）：货架条目原本带 id 且玩家背包无同 id
 * 冲突时保留原 id——器物谱/觉醒账本按 id 追踪，赎回同一实例必须不断联；
 * 无 id 或撞 id 才铸新 id。不按名字猜，同名两件各按实例 id 走。
 */
export function resolveBuyInId(item, inv) {
  const invIds = new Set((inv || []).map((i) => (typeof i === "object" ? i?.id : i)).filter(Boolean));
  if (item?.id && !invIds.has(item.id)) return item.id;
  return `${item?.name || "item"}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * 给 store 层用：把 delta 落进 npcState[npc.id ?? npc.name]，并在记录里留
 * name——再出场/换据点时房间实例 id 会变（pool_ 前缀/重抽），npcTradeOf
 * 按 name 兜底扫描还能找回这笔台账。
 */
export function applyTradeToNpcState(npcState, npc, delta) {
  const key = npc?.id ?? npc?.name;
  if (!key) return npcState || {};
  const prev = npcState?.[key] || {};
  return {
    ...(npcState || {}),
    [key]: { ...prev, name: npc?.name ?? prev.name, trade: applyNpcTradeDelta(prev.trade, delta) },
  };
}

/**
 * 今日货买入（SHOP-1，纯函数）：校验库存与银两 → {ok, price, item, count, npcState, logs}。
 * shelfItem 是 npcStockShelf 给出的货架条目（终价 buyPrice、余量 qty）；
 * 实例 id 每份新造，进背包互不覆盖。
 */
export function buyFromNpcStock(npc, shelfItem, { money = 0, npcState = {}, day = 0, count = 1, recordSale } = {}) {
  const left = shelfItem?.qty ?? 0;
  if (!shelfItem?.stock || left < 1) return { ok: false, logs: [{ t: "sys", text: `  「${shelfItem?.name || "那件货"}」今天卖完了，明日再来。` }] };
  const n = Math.max(1, Math.min(count, left));
  const price = shelfItem.buyPrice * n;
  if (money < price) return { ok: false, logs: [{ t: "sys", text: `  银两不够——「${shelfItem.name}」${n > 1 ? `${n}份` : ""}要 ${price} 两。` }] };
  const { stock: _s, qty: _q, signature: _g, fixedPrice: _f, buyPrice: _b, ...template } = shelfItem;
  const stamp = `${npc?.id ?? npc?.name}_${day}_${shelfItem.name}`;
  const items = Array.from({ length: n }, (_, i) => ({ ...template, id: `${stamp}_${(npcState?.[npc?.id ?? npc?.name]?.stock?.sold?.[shelfItem.name] || 0) + i}`, equipped: false }));
  return {
    ok: true, price, items, count: n,
    npcState: recordSale(npcState, npc, day, shelfItem.name, n),
    logs: [{ t: "item", text: `  你花费${price}两，从${npc?.name || "对方"}那里购得「${shelfItem.name}」${n > 1 ? `×${n}` : ""}。` }],
  };
}
