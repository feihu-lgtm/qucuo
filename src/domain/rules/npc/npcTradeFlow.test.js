// 随身交易·C 通路单测：钟爱价档/割爱放行/sellCoef 分档/三态互斥/买卖落账。
import { describe, it, expect } from "vitest";
import {
  affectionOf, affectionBuyDiscount, tradeDiscountSummary, sellCoefOf, quoteBuy, quoteSell,
  buildCarryShelf, flattenShelf, buyFromNpcCarry, sellToNpcCarry, applyTradeToNpcState,
} from "./npcTradeFlow.js";
import { applyTradeToCarriedItems } from "./npcTrade.js";

const NPC = {
  id: "n_duo", name: "元朵朵",
  carriedItems: [
    { id: "n_duo_ci0", name: "元宝金冠襦装", category: "armor", quality: "橙", slot: "equipment", cherish: 95, price: 888 },
    { id: "n_duo_ci1", name: "沉甸甸的碎银荷包", category: "accessory", quality: "绿", slot: "bag", price: 40 },
    { id: "n_duo_ci2", name: "紫檀木齿轮", category: "misc", quality: "蓝", slot: "bag", price: 30, cherish: 60 },
    { id: "n_duo_m0", name: "铁伯", type: "机关人偶", slot: "mount" },
  ],
};

describe("货架换源：slot 分区 + 归宿过滤", () => {
  it("按 equipment/bag/mount 分区；stolen/dropped 不上架", () => {
    const npc = { ...NPC, carriedItems: [...NPC.carriedItems, { id: "s1", name: "赃物", category: "misc", quality: "白", stolen: true }] };
    const s = buildCarryShelf(npc, 0);
    expect(s.equipment.map(i => i.name)).toEqual(["元宝金冠襦装"]);
    expect(s.bag.map(i => i.name)).toEqual(["沉甸甸的碎银荷包", "紫檀木齿轮"]);
    expect(s.mount.map(i => i.name)).toEqual(["铁伯"]);
    expect(flattenShelf(s).some(i => i.name === "赃物")).toBe(false);
  });
});

describe("钟爱价档（quoteBuy）", () => {
  it("普通件底价；中钟爱 3 倍；挚爱好感不足开天价 5 倍（SHOP-1：包裹除挂载外都能买）", () => {
    const bag = normalize2(NPC.carriedItems[1]);
    expect(quoteBuy(bag, 0)).toEqual({ mode: "normal", price: 40 });
    const mid = normalize2(NPC.carriedItems[2]); // cherish 60
    expect(quoteBuy(mid, 0)).toEqual({ mode: "cherish", price: 90 });
    const bel = normalize2(NPC.carriedItems[0]); // cherish 95
    expect(quoteBuy(bel, 0)).toEqual({ mode: "beloved", price: 4440 });
  });

  it("割爱放行：好感≥60 且挚爱 → 2 倍价", () => {
    const bel = normalize2(NPC.carriedItems[0]);
    expect(quoteBuy(bel, 60)).toEqual({ mode: "geai", price: 1421 }); // 888 * 2 * 0.8（好感60八折）
    expect(quoteBuy(bel, 59)).toEqual({ mode: "beloved", price: 3996 }); // 888 * 5 * 0.9（好感30-59九折）
  });

  it("mount 只展示不可买；sellable=false 压箱底 4 倍价可买", () => {
    const mount = normalize2(NPC.carriedItems[3]);
    expect(quoteBuy(mount, 100)).toEqual({ mode: "mount", price: null });
    // 信物 cherish=90 落挚爱档——好感不够拒售，够 60 可以割爱
    const trophy = { name: "掌门信物令旗", category: "misc", quality: "白" };
    expect(quoteBuy(normalize2(trophy), 0).mode).toBe("beloved");
    const lowCherish = { name: "某物", category: "misc", quality: "白", sellable: false, cherish: 10 };
    expect(quoteBuy(normalize2(lowCherish), 0).mode).toBe("notForSale");
    expect(quoteBuy(normalize2(lowCherish), 0).price).toBeGreaterThan(0);
  });
});

describe("sellCoef 分档", () => {
  it("朵朵 2.5 / 奸商 0.7 / 普通 1.0 / 好感≥80 +0.3", () => {
    expect(sellCoefOf({ name: "元朵朵" }, 0)).toBe(2.5);
    expect(sellCoefOf({ name: "奸商贾", tradeStyle: "讨价还价，雁过拔毛" }, 0)).toBe(0.7);
    expect(sellCoefOf({ name: "路人甲" }, 0)).toBe(1.0);
    // 前置否定/敌对语境是夸他公道，不能误判奸商档
    expect(sellCoefOf({ name: "厉苍山", tradeStyle: "一口唾沫一个钉，从不漫天要价" }, 0)).toBe(1.0);
    expect(sellCoefOf({ name: "燕烈", tradeStyle: "不屑讨价还价，对奸商则会拔刀相向" }, 0)).toBe(1.0);
    expect(sellCoefOf({ name: "路人甲" }, 80)).toBeCloseTo(1.3);
    expect(sellCoefOf({ name: "元朵朵" }, 80)).toBeCloseTo(2.8);
  });

  it("quoteSell 按系数取整，0 价不收", () => {
    expect(quoteSell({ name: "元朵朵" }, { name: "白刀", sellPrice: 10 }, 0)).toBe(25);
    expect(quoteSell({ name: "路人甲" }, { name: "白刀", sellPrice: 10 }, 0)).toBe(10);
    expect(quoteSell({ name: "路人甲" }, { name: "废", sellPrice: 0 }, 0)).toBe(0);
  });
});

describe("买入结算 buyFromNpcCarry", () => {
  it("平价买入：付钱、划掉条目、sold 落账", () => {
    const res = buyFromNpcCarry(NPC, { name: "沉甸甸的碎银荷包" }, { money: 100 });
    expect(res.ok).toBe(true);
    expect(res.price).toBe(40);
    expect(res.nextCarriedItems.map(i => i.name)).not.toContain("沉甸甸的碎银荷包");
    expect(res.nextCarriedItems).toHaveLength(3);
    expect(res.tradeDelta.sold.name).toBe("沉甸甸的碎银荷包");
  });

  it("挚爱好感不足开天价（钱不够买不成、够就成交）→ 好感 60 割爱 2 倍 + 特殊日志", () => {
    const short = buyFromNpcCarry(NPC, { name: "元宝金冠襦装" }, { money: 4439, affection: 0 });
    expect(short.ok).toBe(false);
    const dear = buyFromNpcCarry(NPC, { name: "元宝金冠襦装" }, { money: 9999, affection: 0 });
    expect(dear.ok).toBe(true);
    expect(dear.price).toBe(4440);
    expect(dear.logs[0].text).toContain("天价");
    const geai = buyFromNpcCarry(NPC, { name: "元宝金冠襦装" }, { money: 9999, affection: 60 });
    expect(geai.ok).toBe(true);
    expect(geai.price).toBe(1421);
    expect(geai.logs[0].text).toContain("割爱");
  });

  it("mount 与没钱都买不成；stolen 件互斥不能再卖", () => {
    expect(buyFromNpcCarry(NPC, { name: "铁伯" }, { money: 9999 }).ok).toBe(false);
    expect(buyFromNpcCarry(NPC, { name: "沉甸甸的碎银荷包" }, { money: 10 }).ok).toBe(false);
    const stolenNpc = { ...NPC, carriedItems: NPC.carriedItems.map(i => i.name === "沉甸甸的碎银荷包" ? { ...i, stolen: true } : i) };
    expect(buyFromNpcCarry(stolenNpc, { name: "沉甸甸的碎银荷包" }, { money: 100 }).ok).toBe(false);
  });
});

describe("卖出结算 sellToNpcCarry + 台账", () => {
  it("卖货入对方 bag、bought 落账、下回可被 steal/drop", () => {
    const res = sellToNpcCarry(NPC, { id: "p1", name: "铁剑", sellPrice: 20 }, { affection: 0 });
    expect(res.ok).toBe(true);
    expect(res.price).toBe(50); // 朵朵 2.5
    const bag = res.nextCarriedItems.at(-1);
    expect(bag.slot).toBe("bag");
    expect(bag.stolen).toBe(false);
    expect(res.tradeDelta.bought.name).toBe("铁剑");
    // 转手价=实收价，堵死同一件货低买高卖刷银子
    expect(bag.price).toBe(50);
    // 台账写进 npcState，固化叠加后仍能被偷（stolen:false 在位）
    const npcState = applyTradeToNpcState({}, NPC, res.tradeDelta);
    const back = applyTradeToCarriedItems(NPC.carriedItems, npcState.n_duo.trade);
    expect(back.some(i => i.name === "铁剑" && !i.stolen)).toBe(true);
  });

  it("买卖 roundtrip：买走后 sold 落账，固化出场不再出", () => {
    const buy = buyFromNpcCarry(NPC, { name: "沉甸甸的碎银荷包" }, { money: 100 });
    const npcState = applyTradeToNpcState({}, NPC, buy.tradeDelta);
    const back = applyTradeToCarriedItems(NPC.carriedItems, npcState.n_duo.trade);
    expect(back.map(i => i.name)).not.toContain("沉甸甸的碎银荷包");
    // 老档无 trade 字段兜底：空台账原样返回
    expect(applyTradeToCarriedItems(NPC.carriedItems, undefined)).toBe(NPC.carriedItems);
  });
});

describe("affectionOf", () => {
  it("读 varTree.角色[名].好感度，缺省 0", () => {
    expect(affectionOf({ 角色: { 元朵朵: { 好感度: 70 } } }, "元朵朵")).toBe(70);
    expect(affectionOf({}, "元朵朵")).toBe(0);
  });
});

// normalizeCarryEntry 的薄包装（真实数据层签名带 npc）
import { normalizeCarryEntry } from "./npcCarry.js";
const normalize2 = (entry) => normalizeCarryEntry(NPC, entry);

describe("好感度分级打折与队友专属折上折", () => {
  it("affectionBuyDiscount 五档分界精确", () => {
    expect(affectionBuyDiscount(0)).toBe(1.0);
    expect(affectionBuyDiscount(29)).toBe(1.0);
    expect(affectionBuyDiscount(30)).toBe(0.9);
    expect(affectionBuyDiscount(59)).toBe(0.9);
    expect(affectionBuyDiscount(60)).toBe(0.8);
    expect(affectionBuyDiscount(79)).toBe(0.8);
    expect(affectionBuyDiscount(80)).toBe(0.7);
    expect(affectionBuyDiscount(94)).toBe(0.7);
    expect(affectionBuyDiscount(95)).toBe(0.6);
    expect(affectionBuyDiscount(100)).toBe(0.6);
  });

  it("sellCoefOf 好感平滑分档 + 队友额外 +0.2（兼容元朵朵/奸商/小贩）", () => {
    expect(sellCoefOf({ name: "路人甲" }, 59)).toBeCloseTo(1.0);
    expect(sellCoefOf({ name: "路人甲" }, 60)).toBeCloseTo(1.15);
    expect(sellCoefOf({ name: "路人甲" }, 80)).toBeCloseTo(1.3);
    expect(sellCoefOf({ name: "路人甲" }, 95)).toBeCloseTo(1.45);
    expect(sellCoefOf({ name: "路人甲" }, 95, { isCompanion: true })).toBeCloseTo(1.65);
    expect(sellCoefOf({ name: "元朵朵" }, 95, { isCompanion: true })).toBeCloseTo(3.15);
    expect(sellCoefOf({ name: "奸商贾", tradeStyle: "雁过拔毛" }, 60)).toBeCloseTo(0.85);
    expect(sellCoefOf({ name: "油嘴小贩", id: "peddler_1" }, 60)).toBeCloseTo(1.55);
  });

  it("quoteBuy 叠乘好感与队友 0.8 折、下限保护与三锁禁买仍生效", () => {
    const item = { name: "精钢剑", category: "weapon", slot: "bag", price: 100 };
    expect(quoteBuy(item, 0).price).toBe(100);
    expect(quoteBuy(item, 30).price).toBe(90);
    expect(quoteBuy(item, 60).price).toBe(80);
    expect(quoteBuy(item, 80).price).toBe(70);
    expect(quoteBuy(item, 95).price).toBe(60);
    expect(quoteBuy(item, 80, null, { isCompanion: true }).price).toBe(56); // 100 * 0.7 * 0.8
    expect(quoteBuy(item, 95, null, { isCompanion: true }).price).toBe(48); // 100 * 0.6 * 0.8 >= 40
    // 最小 1 两保护（底价 0 除外）
    const cheap = { name: "粗布", category: "misc", slot: "bag", price: 1 };
    expect(quoteBuy(cheap, 95, null, { isCompanion: true }).price).toBe(1);
    const free = { name: "赠物", category: "misc", slot: "bag", price: 0 };
    expect(quoteBuy(free, 95, null, { isCompanion: true }).price).toBe(0);
    // 三锁禁买与 mount 不受折扣影响
    expect(quoteBuy({ name: "天书残卷", scrollId: "shu", noShop: true, price: 100 }, 95, null, { isCompanion: true })).toEqual({ mode: "notForSale", price: null });
    expect(quoteBuy({ name: "神器", uniqueArtifact: true, price: 100 }, 95, null, { isCompanion: true })).toEqual({ mode: "notForSale", price: null });
    expect(quoteBuy({ name: "坐骑", slot: "mount", price: 100 }, 95, null, { isCompanion: true })).toEqual({ mode: "mount", price: null });
  });

  it("货架展示价与 buyFromNpcCarry 实扣价 100% 一致；quoteSell 与 sellToNpcCarry 一致", () => {
    const compNpc = {
      id: "comp_bai", name: "白栖雪",
      carriedItems: [{ id: "ci_sword", name: "雪山短剑", category: "weapon", slot: "bag", price: 100 }],
    };
    const shelf = buildCarryShelf(compNpc, 80, null, { isCompanion: true });
    const shown = shelf.bag[0].buyPrice;
    expect(shown).toBe(56);
    const bought = buyFromNpcCarry(compNpc, shelf.bag[0], { affection: 80, money: 56, isCompanion: true });
    expect(bought.ok).toBe(true);
    expect(bought.price).toBe(shown);

    const sold = sellToNpcCarry(compNpc, { id: "p_blade", name: "铁刀", sellPrice: 100 }, { affection: 95, isCompanion: true });
    expect(sold.ok).toBe(true);
    expect(sold.price).toBe(quoteSell(compNpc, { sellPrice: 100 }, 95, { isCompanion: true }));
    expect(sold.price).toBe(165);
  });

  it("tradeDiscountSummary 摘要文本", () => {
    expect(tradeDiscountSummary({ affection: 0, isCompanion: false })).toBe("");
    expect(tradeDiscountSummary({ affection: 30, isCompanion: false })).toBe("好感 9 折");
    expect(tradeDiscountSummary({ affection: 80, isCompanion: true })).toBe("队友 8 折 · 好感 7 折");
    expect(tradeDiscountSummary({ affection: 10, isCompanion: true })).toBe("队友 8 折");
  });
});

describe("PR #933 修复：原生货单调打折、无套利防刷银与浮点半两进一", () => {
  it("浮点半两进一：50 × 1.15 === 58、165 × 0.7 === 116", () => {
    // 50 * 1.15 = 57.49999999999999（IEEE-754）→ 必须进一为 58
    expect(quoteSell({ name: "路人甲" }, { sellPrice: 50 }, 60)).toBe(58);
    // 165 * 0.7 = 115.49999999999999（IEEE-754）→ 必须进一为 116
    const item165 = { name: "青铜刀", category: "weapon", slot: "bag", price: 165 };
    expect(quoteBuy(item165, 80).price).toBe(116);
  });

  it("高好感绝不抬高 NPC 原生货买价：好感 0→30→60→80→95 严格单调递减（含元朵朵）", () => {
    const nativeItem = { id: "nat_1", name: "雪域灵茶", category: "misc", slot: "bag", price: 100, sellPrice: 50 };
    const duoNpc = { id: "n_duo", name: "元朵朵", carriedItems: [nativeItem] };
    const tiers = [0, 30, 60, 80, 95];
    const normalPrices = tiers.map((aff) => buildCarryShelf(duoNpc, aff).bag[0].buyPrice);
    expect(normalPrices).toEqual([100, 90, 80, 70, 60]);
    for (let i = 1; i < normalPrices.length; i++) {
      expect(normalPrices[i]).toBeLessThan(normalPrices[i - 1]);
    }
    const compPrices = tiers.map((aff) => buildCarryShelf(duoNpc, aff, null, { isCompanion: true }).bag[0].buyPrice);
    expect(compPrices).toEqual([80, 72, 64, 56, 48]);
    for (let i = 1; i < compPrices.length; i++) {
      expect(compPrices[i]).toBeLessThan(compPrices[i - 1]);
    }
  });

  it("无套利不变量：高好感 100 + 队友先卖再买与先买再卖均 0 套利，且货架价与实扣价 100% 一致", () => {
    const compNpc = {
      id: "comp_bai", name: "白栖雪", companion: true,
      carriedItems: [],
    };
    const item = { id: "p_blade", name: "铁刀", category: "weapon", sellPrice: 100, buyPrice: 200 };
    // quoteSell 不超过同条件买入价（200 * 0.6 * 0.8 = 96），堵死先买再卖套利
    const sold = sellToNpcCarry(compNpc, item, { affection: 100, isCompanion: true });
    expect(sold.ok).toBe(true);
    expect(sold.price).toBe(96);
    expect(sold.entry.price).toBe(200);
    expect(sold.entry.buybackFloor).toBe(96);

    const npcAfterSell = { ...compNpc, carriedItems: sold.nextCarriedItems };
    // 即使叠加 0.80 降价局势，带 buybackFloor 的回购件买价也绝不低于实付收购价 96 两
    const shelf = buildCarryShelf(npcAfterSell, 100, { all: 0.8 }, { isCompanion: true });
    const shownBuy = shelf.bag[0].buyPrice;
    expect(shownBuy).toBeGreaterThanOrEqual(sold.price);

    const boughtBack = buyFromNpcCarry(npcAfterSell, shelf.bag[0], {
      affection: 100, money: 1000, priceMod: { all: 0.8 }, isCompanion: true,
    });
    expect(boughtBack.ok).toBe(true);
    expect(boughtBack.price).toBe(shownBuy);
    expect(boughtBack.price).toBeGreaterThanOrEqual(sold.price);

    // 冤种溢价 NPC（元朵朵 3.15x）对无 buyPrice 杂物先卖再买同样 0 套利
    const duoComp = { id: "imported_元朵朵", name: "元朵朵", companion: true, carriedItems: [] };
    const soldToDuo = sellToNpcCarry(duoComp, { id: "p_gem", name: "碎玉", sellPrice: 40 }, { affection: 100, isCompanion: true });
    expect(soldToDuo.ok).toBe(true);
    expect(soldToDuo.price).toBe(126); // 40 * 3.15
    expect(soldToDuo.entry.buybackFloor).toBe(126);
    const duoAfter = { ...duoComp, carriedItems: soldToDuo.nextCarriedItems };
    const duoShelf = buildCarryShelf(duoAfter, 100, { all: 0.8 }, { isCompanion: true });
    expect(duoShelf.bag[0].buyPrice).toBeGreaterThanOrEqual(soldToDuo.price);
    const duoBuyBack = buyFromNpcCarry(duoAfter, duoShelf.bag[0], {
      affection: 100, money: 1000, priceMod: { all: 0.8 }, isCompanion: true,
    });
    expect(duoBuyBack.ok).toBe(true);
    expect(duoBuyBack.price).toBe(duoShelf.bag[0].buyPrice);
    expect(duoBuyBack.price).toBeGreaterThanOrEqual(soldToDuo.price);
  });
});
