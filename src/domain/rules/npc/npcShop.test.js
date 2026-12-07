// SHOP-1 NPC 货架统一：身份货 + 店里陈列 + 招牌货，按游戏日刷新、按份数补满；口述买东西的解析与裁决。
import { describe, expect, it } from "vitest";
import {
  npcDailyStock, npcShopRole, npcStockShelf, parseBuyRequest, planVerbalPurchase, purchaseReceipt, recordStockSale, stockSoldToday,
} from "./npcShop.js";

const LAOSUN = {
  id: "resident_laosun", name: "老孙", innerRoom: "老孙饭馆", title: "饭馆掌柜", brief: "老孙饭馆掌柜，颠勺走镖出身的汉人汉子", levelCap: 1,
  carriedItems: [
    { name: "市集杀猪刀", category: "weapon", quality: "白" },
    { name: "熊曲鱼汤面", category: "misc", quality: "绿" },
    { name: "老孙饭馆的糌粑", category: "misc", quality: "白" },
  ],
};
const GUARD = { id: "g1", name: "护院", title: "护院武师", brief: "土司府看门的武师", levelCap: 2, carriedItems: [] };

describe("身份与今日货", () => {
  it("按称号/简介/铺面定店型：饭馆掌柜是做买卖的粮食铺，武师不是掌柜", () => {
    expect(npcShopRole(LAOSUN)).toMatchObject({ types: ["粮食铺"], merchant: true });
    expect(npcShopRole(GUARD).merchant).toBe(false);
  });

  it("掌柜的随身杂物是招牌货（份数翻倍），家当不进今日货；掌柜 5 件以上身份货", () => {
    const stock = npcDailyStock(LAOSUN, { district: "鱼定村", day: 3 });
    const sig = stock.filter((s) => s.signature).map((s) => s.name);
    expect(sig).toEqual(["熊曲鱼汤面", "老孙饭馆的糌粑"]);
    expect(stock.find((s) => s.name === "老孙饭馆的糌粑").qty).toBe(10);
    expect(stock.some((s) => s.name === "市集杀猪刀")).toBe(false);
    expect(stock.filter((s) => !s.signature).length).toBeGreaterThanOrEqual(5);
  });

  it("同一天同一人货单固定，换一天会变；不同人各有各的货", () => {
    const names = (npc, day) => npcDailyStock(npc, { district: "鱼定村", day }).map((s) => s.name).join("|");
    expect(names(LAOSUN, 4)).toBe(names(LAOSUN, 4));
    const days = new Set([1, 2, 3, 4, 5, 6].map((d) => names(LAOSUN, d)));
    expect(days.size).toBeGreaterThan(1);
    expect(names(GUARD, 4)).not.toBe(names(LAOSUN, 4));
  });

  it("非掌柜也有 2~3 件随身余货；同伴不做买卖", () => {
    const n = npcDailyStock(GUARD, { district: "鱼定土司", day: 2 }).length;
    expect(n).toBeGreaterThanOrEqual(2);
    expect(n).toBeLessThanOrEqual(3);
    expect(npcDailyStock({ ...GUARD, companion: true }, { day: 2 })).toEqual([]);
  });
});

describe("库存与价格", () => {
  it("当日售出扣余量、售罄下架，跨日补满", () => {
    const shelf = (npcState, day) => npcStockShelf(LAOSUN, { npcState, district: "鱼定村", day });
    const noodle = (list) => list.find((s) => s.name === "熊曲鱼汤面");
    expect(noodle(shelf({}, 3)).qty).toBe(6);
    let st = recordStockSale({}, LAOSUN, 3, "熊曲鱼汤面", 5);
    expect(noodle(shelf(st, 3)).qty).toBe(1);
    st = recordStockSale(st, LAOSUN, 3, "熊曲鱼汤面", 1);
    expect(noodle(shelf(st, 3))).toBeUndefined();
    expect(noodle(shelf(st, 4)).qty).toBe(6);
    expect(stockSoldToday(st, LAOSUN, 4)).toEqual({});
  });

  it("终价=底价×局势倍率→智谋折扣→声望系数，标 fixedPrice", () => {
    const base = npcStockShelf(LAOSUN, { district: "鱼定村", day: 3 }).find((s) => s.name === "熊曲鱼汤面");
    const dear = npcStockShelf(LAOSUN, { district: "鱼定村", day: 3, priceMod: { all: 2 } }).find((s) => s.name === "熊曲鱼汤面");
    expect(base.fixedPrice).toBe(true);
    expect(dear.buyPrice).toBe(base.buyPrice * 2);
    const half = npcStockShelf(LAOSUN, { district: "鱼定村", day: 3, repCoef: 0.5 }).find((s) => s.name === "熊曲鱼汤面");
    expect(half.buyPrice).toBe(Math.ceil(base.buyPrice * 0.5));
  });
});

describe("口述买东西", () => {
  it("抽出要买什么与份数；只说买东西/看货不算", () => {
    expect(parseBuyRequest("老孙，我买碗面")).toEqual({ want: "面", qty: 1 });
    expect(parseBuyRequest("来三碗面！")).toEqual({ want: "面", qty: 3 });
    expect(parseBuyRequest("我买个包子")).toEqual({ want: "包子", qty: 1 });
    expect(parseBuyRequest("给我来两壶青稞酒吧")).toEqual({ want: "青稞酒", qty: 2 });
    expect(parseBuyRequest("掌柜的，买点东西")).toBeNull();
    expect(parseBuyRequest("看看你有什么货")).toBeNull();
  });

  const SHELF = [
    { name: "熊曲鱼汤面", buyPrice: 18, qty: 2, stock: true },
    { name: "老孙饭馆的糌粑", buyPrice: 10, qty: 10, stock: true },
    { name: "青稞酒", buyPrice: 6, qty: 1 },
  ];

  it("「买面」兜底到鱼汤面；「来三碗面」库存只剩两碗就卖两碗", () => {
    expect(planVerbalPurchase(SHELF, "我买碗面", 100)).toMatchObject({ status: "deal", count: 1, total: 18, item: { name: "熊曲鱼汤面" } });
    expect(planVerbalPurchase(SHELF, "来三碗面", 100)).toMatchObject({ status: "deal", count: 2, asked: 3, total: 36 });
  });

  it("没有的东西、钱不够、只问价各有回执，价钱只给货架实价", () => {
    const none = planVerbalPurchase(SHELF, "我买个包子", 100);
    expect(none.status).toBe("notFound");
    expect(purchaseReceipt("老孙", none)).toContain("没有「包子」");
    expect(purchaseReceipt("老孙", none)).toContain("青稞酒（6两，余1）");
    expect(planVerbalPurchase(SHELF, "我买碗面", 10).status).toBe("noMoney");
    expect(purchaseReceipt("老孙", planVerbalPurchase(SHELF, "来三碗面", 100))).toContain("只剩2份");
    expect(purchaseReceipt("老孙", planVerbalPurchase(SHELF, "看看货", 100))).toContain("问价看货");
  });

  it("买「雕梅扣肉食谱」只匹配食谱卷轴，绝不退回误卖普通食材「雕梅」", () => {
    const shelfWithScroll = [
      { name: "雕梅", buyPrice: 8, qty: 3, stock: true },
      { name: "雕梅扣肉配方", recipeName: "雕梅扣肉", tags: ["食谱"], buyPrice: 50, qty: 1, stock: true },
    ];
    expect(planVerbalPurchase(shelfWithScroll, "我买张雕梅扣肉食谱", 100)).toMatchObject({
      status: "deal", count: 1, total: 50, item: { name: "雕梅扣肉配方" },
    });
    const shelfIngredientOnly = [{ name: "雕梅", buyPrice: 8, qty: 3, stock: true }];
    expect(planVerbalPurchase(shelfIngredientOnly, "我买张雕梅扣肉食谱", 100).status).toBe("notFound");
  });

  it("招牌项买不起但货架上有买得起的同类匹配项时，回退到买得起的那份成交", () => {
    const shelf = [
      { name: "熊曲鱼汤面", buyPrice: 18, qty: 2, stock: true, signature: true },
      { name: "酥油炒面", buyPrice: 10, qty: 3, stock: true, signature: false },
    ];
    expect(planVerbalPurchase(shelf, "我买碗面", 100)).toMatchObject({
      status: "deal", count: 1, total: 18, item: { name: "熊曲鱼汤面" },
    });
    expect(planVerbalPurchase(shelf, "我买碗面", 12)).toMatchObject({
      status: "deal", count: 1, total: 10, item: { name: "酥油炒面" },
    });
  });
});
