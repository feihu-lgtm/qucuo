// SHOP-1 口述买东西 + 交易后货架刷新。
// 口述「买碗面」「来三碗面」：按对方货架（随身之物 + 今日货）直接成交，扣钱、进包、记当日售出；
// 说不出具体东西（只是问价看货）或货架没有，返回 null，由调用方照旧开交易面板。
// 判官回执与回合后执行共用 planForNpc，叙事里写的成交价与实扣价同源。
import { findTradeTarget, tradeWithNpc, updateCompanionCarriedItems } from "./exchange.js";
import { affectionOf, applyTradeToNpcState, buyFromNpcCarry, buyFromNpcStock, resolveBuyInId } from "../../domain/rules/npc/npcTradeFlow.js";
import { planVerbalPurchase, purchaseReceipt, recordStockSale } from "../../domain/rules/npc/npcShop.js";
import { calendarOf } from "../../domain/rules/time/calendar.js";

// 货架全量：随身之物每件只有 1 份，今日货带余量。
function shelfOf(shop) {
  return (shop?.items || []).map((item) => (item.stock ? item : { ...item, qty: 1 }));
}

export function planForNpc(state, npc, text) {
  const opened = npc ? tradeWithNpc(state, npc) : null;
  if (!opened?.shop) return null;
  return { shop: opened.shop, plan: planVerbalPurchase(shelfOf(opened.shop), text, state.char?.money || 0) };
}

const moneyLine = (before, after) => ({ t: "stat", text: `  银两 ${before} → ${after}` });

// 口述成交：返回 feature result（changes/logs），不成交返回 null。
export function settleVerbalPurchase(state, npc, text) {
  const planned = planForNpc(state, npc, text);
  if (planned?.plan?.status !== "deal") return null;
  const { plan, shop } = planned;
  const money = state.char?.money || 0;
  if (plan.item.stock) {
    const res = buyFromNpcStock(npc, plan.item, {
      money, npcState: state.npcState, day: calendarOf(state.time).day, count: plan.count, recordSale: recordStockSale,
    });
    if (!res.ok) return { logs: res.logs };
    return {
      changes: { char: { ...state.char, money: money - res.price }, inv: [...(state.inv || []), ...res.items], npcState: res.npcState },
      logs: [...res.logs, moneyLine(money, money - res.price)],
    };
  }
  const target = findTradeTarget(state, npc);
  const liveNpc = target?.npc || npc;
  const res = buyFromNpcCarry(liveNpc, plan.item, { affection: affectionOf(state.varTree, liveNpc.name), money, priceMod: shop.priceMod || null, isCompanion: Boolean(shop.isCompanion || target?.isCompanion) });
  if (!res.ok) return { logs: res.logs };
  const nextNpc = { ...liveNpc, carriedItems: res.nextCarriedItems };
  const ownerPatch = target?.source === "companion" && target.companionKey
    ? { companionState: updateCompanionCarriedItems(state.companionState, target.companionKey, res.nextCarriedItems) }
    : { room: { ...state.room, npcs: (state.room?.npcs || []).map((n) => (n === liveNpc || (liveNpc.id && n.id === liveNpc.id) ? nextNpc : n)) } };
  return {
    changes: {
      char: { ...state.char, money: money - res.price },
      inv: [...(state.inv || []), { ...plan.item, id: resolveBuyInId(plan.item, state.inv), equipped: false }],
      ...ownerPatch,
      npcState: applyTradeToNpcState(state.npcState, liveNpc, res.tradeDelta),
    },
    logs: [...res.logs, moneyLine(money, money - res.price)],
  };
}

// 判官回执：交易意向按货架实价写；找不到对方时退回通用问价口径。
export function tradeIntentReceipt(state, npcs, intent) {
  const npc = (npcs || []).find((n) => n?.name === intent.target);
  return purchaseReceipt(intent.target, npc ? planForNpc(state, npc, intent.text)?.plan : null);
}

// 交易面板买卖之后按对方最新状态重建货架（刚买走的下架、余量减一）。
export function refreshTradingShop(state, shop) {
  const target = findTradeTarget(state, shop);
  return target?.npc ? tradeWithNpc(state, target.npc).shop || null : null;
}

// 交易面板买今日货：校验 + 返回要落的各项（UI 层逐项 set）。
export function buyStockFromShop(state, shop, item) {
  const target = findTradeTarget(state, shop);
  if (!target?.npc) return { ok: false, logs: [{ t: "sys", text: "  对方已经不在此地了。" }] };
  return buyFromNpcStock(target.npc, item, {
    money: state.char?.money || 0, npcState: state.npcState, day: calendarOf(state.time).day, recordSale: recordStockSale,
  });
}
