// SHOP-1 口述成交与交易后货架刷新。
import { describe, expect, it } from "vitest";
import { buyStockFromShop, refreshTradingShop, settleVerbalPurchase, tradeIntentReceipt } from "./verbalBuy.js";
import { tradeWithNpc } from "./exchange.js";

const LAOSUN = {
  id: "resident_laosun", name: "老孙", innerRoom: "老孙饭馆", title: "饭馆掌柜", levelCap: 1,
  carriedItems: [{ name: "熊曲鱼汤面", category: "misc", quality: "绿" }, { name: "市集杀猪刀", category: "weapon", quality: "白" }],
};
const mk = (money = 200, npcState = {}) => ({
  char: { money, special: {} }, companionState: {}, flags: [], inv: [], questProgress: {}, npcState,
  room: { name: "鱼定村", npcs: [LAOSUN] }, skills: [], time: 24 * 3 + 10, varTree: { 角色: {}, 世界: {} },
});

describe("口述成交", () => {
  it("「来三碗面」按今日货成交：扣钱、进包三份、记当日售出、带银两变动行", () => {
    const res = settleVerbalPurchase(mk(), LAOSUN, "来三碗面");
    const noodles = res.changes.inv.filter((i) => i.name === "熊曲鱼汤面");
    expect(noodles).toHaveLength(3);
    expect(new Set(noodles.map((i) => i.id)).size).toBe(3);
    const spent = 200 - res.changes.char.money;
    expect(spent).toBeGreaterThan(0);
    expect(res.changes.npcState.resident_laosun.stock.sold["熊曲鱼汤面"]).toBe(3);
    expect(res.logs.at(-1).text).toBe(`  银两 200 → ${200 - spent}`);
  });

  it("货架没有或只问价不成交（交还调用方开面板）；回执按实价写", () => {
    expect(settleVerbalPurchase(mk(), LAOSUN, "我买个包子")).toBeNull();
    expect(settleVerbalPurchase(mk(), LAOSUN, "看看货")).toBeNull();
    const receipt = tradeIntentReceipt(mk(), [LAOSUN], { target: "老孙", text: "我买碗面" });
    expect(receipt).toMatch(/系统已成交，付银\d+两/);
  });

  it("买随身家当也能口述成交，对方身上那件随之下架", () => {
    const res = settleVerbalPurchase(mk(500), LAOSUN, "把那把杀猪刀卖我");
    expect(res).toBeNull(); // 「卖我」不是买的说法：交给面板
    const buy = settleVerbalPurchase(mk(500), LAOSUN, "我要买市集杀猪刀");
    expect(buy.changes.inv.map((i) => i.name)).toEqual(["市集杀猪刀"]);
    expect(buy.changes.room.npcs[0].carriedItems.some((i) => i.name === "市集杀猪刀")).toBe(false);
  });
});

describe("交易面板", () => {
  it("今日货买一份余量减一；刷新货架后反映出来", () => {
    const state = mk();
    const shop = tradeWithNpc(state, LAOSUN).shop;
    const noodle = shop.items.find((i) => i.stock && i.name === "熊曲鱼汤面");
    const res = buyStockFromShop(state, shop, noodle);
    expect(res.ok).toBe(true);
    const after = refreshTradingShop({ ...state, npcState: res.npcState }, shop);
    expect(after.items.find((i) => i.stock && i.name === "熊曲鱼汤面").qty).toBe(noodle.qty - 1);
    // 招牌货只在今日货里出，随身之物里不重复
    expect(shop.items.filter((i) => i.name === "熊曲鱼汤面")).toHaveLength(1);
  });
});
