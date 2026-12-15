// SHOP-1 口述成交与交易后货架刷新。
import { describe, expect, it } from "vitest";
import { buyStockFromShop, refreshTradingShop, settleVerbalPurchase, tradeIntentReceipt } from "./verbalBuy.js";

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

import { findTradeTarget, tradeWithNpc, updateCompanionCarriedItems } from "./exchange.js";
import { buyFromNpcCarry, sellToNpcCarry } from "../../domain/rules/npc/npcTradeFlow.js";

describe("PR #933 随行队友交易落账与远地留守拦截", () => {
  it("招募后不在 room.npcs 的随行队友（元朵朵）：开摊补货写回 companionState，且买卖与刷新正常落账", () => {
    const state = {
      time: 6,
      char: { name: "主角", money: 1000, special: { 智谋: 5, 魅力: 5 } },
      inv: [{ id: "p_tea", name: "边茶饼", category: "misc", sellPrice: 20, buyPrice: 40 }],
      room: { id: "tiandu_sq", name: "天都镇", npcs: [] },
      innerRoomName: null,
      npcState: {},
      varTree: { 角色: { 元朵朵: { 好感度: 80 } } },
      companionState: {
        imported_元朵朵: {
          unlocked: true,
          active: true,
          label: "元朵朵",
          data: { id: "imported_元朵朵", name: "元朵朵", carriedItems: [] },
        },
        snowLeopard: {
          unlocked: true,
          active: false,
          form: "human",
          humanName: "白栖雪",
          data: { id: "snowLeopard", name: "雪豹", carriedItems: [{ id: "sl_1", name: "雪莲", category: "misc", slot: "bag", price: 50 }] },
        },
      },
    };
    // 化形名同样能经 findTradeTarget 命中随行队友
    const baiTarget = findTradeTarget(state, { npcName: "白栖雪" });
    expect(baiTarget?.source).toBe("companion");
    expect(baiTarget?.companionKey).toBe("snowLeopard");
    expect(baiTarget?.npc.carriedItems[0].name).toBe("雪莲");

    // 开摊：元朵朵触发日更补货，补货结果经 changes.companionState 持久化
    const opened = tradeWithNpc(state, { id: "imported_元朵朵", name: "元朵朵", companion: true, carriedItems: [] });
    expect(opened.shop).toBeTruthy();
    expect(opened.shop.isCompanion).toBe(true);
    expect(opened.changes?.companionState?.imported_元朵朵?.data?.carriedItems?.length).toBeGreaterThan(0);

    const afterOpen = {
      ...state,
      companionState: opened.changes.companionState,
      npcState: opened.changes.npcState,
    };
    const target = findTradeTarget(afterOpen, opened.shop);
    expect(target?.source).toBe("companion");
    expect(target?.companionKey).toBe("imported_元朵朵");

    // 买入一件并写回 companionState，再 refreshTradingShop 仍保持开摊且该件已下架
    const buyItem = opened.shop.items.find((i) => !i.notForSale && !i.stock);
    expect(buyItem).toBeTruthy();
    const buyRes = buyFromNpcCarry(target.npc, buyItem, { affection: 80, money: 1000, isCompanion: true });
    expect(buyRes.ok).toBe(true);
    const afterBuy = {
      ...afterOpen,
      companionState: updateCompanionCarriedItems(afterOpen.companionState, target.companionKey, buyRes.nextCarriedItems),
    };
    expect(afterBuy.companionState.imported_元朵朵.data.carriedItems.some((i) => i.id === buyItem.id)).toBe(false);
    const refreshedAfterBuy = refreshTradingShop(afterBuy, opened.shop);
    expect(refreshedAfterBuy).toBeTruthy();
    expect(refreshedAfterBuy.items.some((i) => i.id === buyItem.id)).toBe(false);

    // 卖出一件并写回 companionState，再 refreshTradingShop 货架出现回购件且不低于卖价
    const targetForSell = findTradeTarget(afterBuy, opened.shop);
    const sellRes = sellToNpcCarry(targetForSell.npc, state.inv[0], { affection: 80, isCompanion: true });
    expect(sellRes.ok).toBe(true);
    const afterSell = {
      ...afterBuy,
      companionState: updateCompanionCarriedItems(afterBuy.companionState, targetForSell.companionKey, sellRes.nextCarriedItems),
    };
    const refreshedAfterSell = refreshTradingShop(afterSell, opened.shop);
    const soldBack = refreshedAfterSell.items.find((i) => i.id === "p_tea");
    expect(soldBack).toBeTruthy();
    expect(soldBack.buyPrice).toBeGreaterThanOrEqual(sellRes.price);
  });

  it("远地留守队友从队伍详单开摊（入参未带 npc.stationed）直接拒收且不触发补货", () => {
    const baseState = {
      time: 6,
      char: { name: "主角", money: 1000 },
      inv: [],
      room: { id: "tiandu_sq", name: "天都镇", npcs: [] },
      innerRoomName: null,
      npcState: {},
      varTree: {},
      companionState: {
        imported_元朵朵: {
          unlocked: true,
          active: false,
          label: "元朵朵",
          stationed: { district: "打箭炉", roomId: "dajianlu_inn", roomName: "客栈" },
          data: { id: "imported_元朵朵", name: "元朵朵", carriedItems: [] },
        },
      },
    };
    // 跨据点隔空开摊被拒且不写补货
    const crossDistrict = tradeWithNpc(baseState, { id: "imported_元朵朵", name: "元朵朵", companion: true });
    expect(crossDistrict.shop).toBeUndefined();
    expect(crossDistrict.changes).toBeUndefined();
    expect(crossDistrict.logs[0].text).toContain("留守");
    expect(findTradeTarget(baseState, { npcId: "imported_元朵朵", npcName: "元朵朵" })).toBeNull();

    // 同据点不同内层房同样被拒且不写补货
    const diffInner = {
      ...baseState,
      room: { id: "dajianlu", name: "打箭炉", npcs: [] },
      innerRoomName: "集市",
    };
    const crossInner = tradeWithNpc(diffInner, { id: "imported_元朵朵", name: "元朵朵", companion: true });
    expect(crossInner.shop).toBeUndefined();
    expect(crossInner.changes).toBeUndefined();
    expect(crossInner.logs[0].text).toContain("留守");
  });

  it("口头买回队友武器保留原实例 ID（不丢失 itemAwaken 追踪），背包撞 ID 时才铸新 ID", () => {
    const weapon = { id: "awaken_sword_01", name: "青霜剑", category: "weapon", quality: "蓝", slot: "bag", price: 100 };
    const state = {
      time: 12,
      char: { name: "主角", money: 500, special: { 智谋: 5, 魅力: 5 } },
      inv: [],
      room: { id: "tiandu_sq", name: "天都镇", npcs: [] },
      innerRoomName: null,
      npcState: {},
      varTree: { 角色: { 白栖雪: { 好感度: 80 } } },
      companionState: {
        snowLeopard: {
          unlocked: true,
          active: true,
          form: "human",
          humanName: "白栖雪",
          data: { id: "snowLeopard", name: "雪豹", carriedItems: [weapon] },
        },
      },
    };
    const compNpc = { id: "snowLeopard", name: "白栖雪", companion: true, carriedItems: [] };
    const settled = settleVerbalPurchase(state, compNpc, "买青霜剑");
    expect(settled?.changes?.inv).toHaveLength(1);
    expect(settled.changes.inv[0].id).toBe("awaken_sword_01");
    expect(settled.changes.companionState.snowLeopard.data.carriedItems).toHaveLength(0);

    // 若背包已有同 ID 实例，则铸新 ID 防冲突
    const conflictState = { ...state, inv: [{ id: "awaken_sword_01", name: "青霜剑" }] };
    const settledConflict = settleVerbalPurchase(conflictState, compNpc, "买青霜剑");
    expect(settledConflict?.changes?.inv).toHaveLength(2);
    expect(settledConflict.changes.inv[1].id).not.toBe("awaken_sword_01");
  });

  it("Devin Review：模型生成 NPC 携带非数字报价时，fixateNpcs 剥离且口述购买绝不把银两写成 NaN", async () => {
    const { fixateNpcs } = await import("../../engine/act/postCommit/npcFixation.js");
    const { buyFromNpcCarry, quoteBuy } = await import("../../domain/rules/npc/npcTradeFlow.js");
    const p = {
      room: {
        name: "天都镇",
        npcs: [{
          name: "过路刀客",
          brief: "背着包袱的游侠",
          carry: [{ name: "短刀", category: "weapon", quality: "绿", price: "二十两", cherish: "极高" }],
        }],
      },
    };
    fixateNpcs({
      p,
      room: { name: "天都镇", npcs: [] },
      innerRoomName: null,
      narrativeText: "",
      varTree: { 角色: {}, 世界: {} },
      time: 10,
      systemAcceptedNames: new Set(["过路刀客"]),
      luck: 5,
      npcState: {},
    });
    const fixedNpc = p.room.npcs[0];
    const dagger = fixedNpc.carriedItems.find((it) => it.name === "短刀");
    expect(Number.isFinite(dagger.buyPrice)).toBe(true);
    expect(dagger.price).toBeUndefined();
    expect(dagger.cherish).toBeUndefined();

    // 即使旧数据直接带入非法字符串 price，结算也不得把银两写成 NaN
    const corruptedNpc = {
      id: "bad_npc",
      name: "坏账货郎",
      carriedItems: [{ id: "bad_1", name: "短刀", category: "weapon", quality: "绿", price: "二十两" }],
    };
    const q = quoteBuy(corruptedNpc.carriedItems[0], 0);
    expect(Number.isFinite(q.price)).toBe(true);
    const directBuy = buyFromNpcCarry(corruptedNpc, corruptedNpc.carriedItems[0], { affection: 0, money: 100 });
    expect(directBuy.ok).toBe(true);
    expect(Number.isFinite(directBuy.price)).toBe(true);

    const state = {
      char: { name: "少侠", money: 100 },
      inv: [],
      time: 10,
      room: { name: "天都镇", npcs: [fixedNpc] },
      varTree: { 角色: {} },
      npcState: {},
    };
    const res = settleVerbalPurchase(state, fixedNpc, "买短刀");
    expect(res?.changes?.char?.money).not.toBeNaN();
    expect(Number.isFinite(res?.changes?.char?.money)).toBe(true);
  });
});
