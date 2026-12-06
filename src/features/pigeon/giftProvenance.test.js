import { describe, expect, it } from "vitest";
import { inboundLetterResult, rollInboundGift } from "./inbound.js";
import { applyPigeonReply } from "./logic.js";
import { giftNpc } from "../npc/logic.js";
import { findNpcObject } from "../../domain/rules/npc/npcLookup.js";
import { identityGoodsOf, PLAYER_ID } from "../../domain/rules/life/favorLedger.js";

const apply = (state, result) => {
  const next = { ...state };
  for (const [k, v] of Object.entries(result.changes || {})) next[k] = typeof v === "function" ? v(next[k]) : v;
  return next;
};
const SUN_GOODS = identityGoodsOf(findNpcObject({}, "老孙")).map((g) => g.name);
const base = (aff, over = {}) => ({
  char: { name: "少侠", money: 30, pigeons: 0, hp: [20, 40], special: { 体魄: 5 } },
  room: { name: "鱼定村", npcs: [], items: [] },
  inv: [], flags: [], skills: [], time: 240,
  varTree: { 角色: { 老孙: { 好感度: aff, 飞鸽: [] } }, 世界: { 来信待发: [] } },
  ...over,
});
const npcGift = (from, day, source = "npcGift") => ({ from, to: PLAYER_ID, kind: "gift", weight: 1, day, reason: "", settled: false, source, item: "旧物" });
const withLedger = (state, 人情) => ({ ...state, varTree: { ...state.varTree, 世界: { ...state.varTree.世界, 人情 } } });

describe("COOK-6 来信附礼取身份家当", () => {
  it("60/80/95 三档掷出的礼全部来自老孙的身份家当，不从物件志凭空生成", () => {
    for (const aff of [60, 80, 95]) {
      for (let at = 0; at < 1; at += 0.05) {
        const rolls = [0, at];
        const item = rollInboundGift(base(aff), "老孙", () => rolls.shift() ?? 0);
        expect(item).not.toBeNull();
        expect(SUN_GOODS).toContain(item.name);
      }
    }
  });

  it("全图当日已送 2 件、或老孙 7 天内送过，就不附礼；冷却过后恢复", () => {
    const day = 10;
    expect(rollInboundGift(withLedger(base(80), [npcGift("甲", day), npcGift("乙", day, "returnGift")]), "老孙", () => 0)).toBeNull();
    expect(rollInboundGift(withLedger(base(80), [npcGift("老孙", day - 6)]), "老孙", () => 0)).toBeNull();
    expect(rollInboundGift(withLedger(base(80), [npcGift("老孙", day - 7)]), "老孙", () => 0)).not.toBeNull();
  });

  it("AI 成功：礼挂信上、老孙身上那件标送出、人情账记一笔", () => {
    const sun = { name: "老孙", carriedItems: [{ id: "s1", name: "熊曲鱼汤面", category: "misc", quality: "绿", tags: ["食品"] }] };
    const state = base(70, { room: { name: "鱼定村", npcs: [sun], items: [] } });
    const letter = { id: "L1", npcName: "老孙", arriveTime: 240 };
    const next = apply(state, inboundLetterResult(state, letter, "近来可好", () => 0));
    expect(next.varTree.角色.老孙.飞鸽[0].giftItem).toMatchObject({ name: "熊曲鱼汤面", quality: "绿" });
    expect(next.room.npcs[0].carriedItems[0]).toMatchObject({ id: "s1", dropped: true });
    expect(next.varTree.世界.人情).toMatchObject([{ from: "老孙", to: PLAYER_ID, kind: "gift", source: "npcGift", item: "熊曲鱼汤面", day: 10, settled: false }]);
  });

  it("AI 失败：兜底成信但不附礼，银两/背包/好感/人情账/老孙身上都不变", () => {
    const sun = { name: "老孙", carriedItems: [{ id: "s1", name: "熊曲鱼汤面", category: "misc", quality: "绿" }] };
    const state = base(99, { room: { name: "鱼定村", npcs: [sun], items: [] } });
    const result = inboundLetterResult(state, { id: "L2", npcName: "老孙", arriveTime: 240 }, "", () => 0);
    const next = apply(state, result);
    expect(result.changes.room).toBeUndefined();
    expect(next.varTree.角色.老孙.飞鸽[0].giftItem).toBeUndefined();
    expect(next.varTree.角色.老孙.好感度).toBe(99);
    expect(next.varTree.世界.人情).toBeUndefined();
    expect(next.char.money).toBe(30);
    expect(next.inv).toEqual([]);
    expect(next.room).toBe(state.room);
  });
});

describe("COOK-6 回信回礼溯源", () => {
  const letter = { id: "R1", npcName: "老孙", arriveTime: 240, giftName: "茶叶", sentContent: "薄礼" };
  const replyState = (carriedItems) => base(70, {
    room: { name: "鱼定村", npcs: [{ name: "老孙", carriedItems }], items: [] },
    varTree: { 角色: { 老孙: { 好感度: 70, 飞鸽: [] } }, 世界: { 飞鸽待回: [letter] } },
  });

  it("AI 标的回礼不在家当里：不凭空造物，改从家当挑一件", () => {
    const state = replyState([{ id: "s2", name: "青稞酒饼", category: "misc", quality: "白" }]);
    const next = apply(state, applyPigeonReply(state, letter, "多谢。⟦回礼:倚天剑|weapon⟧"));
    expect(next.varTree.角色.老孙.飞鸽[0].giftItem).toMatchObject({ name: "青稞酒饼" });
    expect(next.varTree.世界.人情).toMatchObject([{ source: "returnGift", item: "青稞酒饼", settled: true }]);
  });

  it("家当里一无可送：AI 标了回礼也不回", () => {
    const state = replyState([]);
    const result = applyPigeonReply(state, letter, "多谢。⟦回礼:倚天剑|weapon⟧");
    const next = apply(state, result);
    expect(next.varTree.角色.老孙.飞鸽[0].giftItem).toBeUndefined();
    expect(next.varTree.世界.人情).toBeUndefined();
    expect(result.logs.map((l) => l.text).join()).toContain("没有回赠");
  });
});

describe("COOK-6 exchange 赠礼通道", () => {
  it("玩家送礼结清此人送来的礼", () => {
    const item = { id: "g1", name: "青布", category: "misc", quality: "白" };
    const state = withLedger(base(50, { inv: [item] }), [npcGift("老孙", 3)]);
    const next = apply(state, giftNpc(state, { name: "老孙" }, item, 1));
    expect(next.varTree.世界.人情[0].settled).toBe(true);
  });

  it("darkGiftOutcome 挂点：纯函数返回结果即接管，入参不被改", () => {
    const item = { id: "g2", name: "青布", category: "misc", quality: "白" };
    const state = Object.freeze(base(50, { inv: [item] }));
    const seen = [];
    const takeover = { logs: [{ t: "sys", text: "暗礼" }] };
    const result = giftNpc(state, { name: "老孙" }, item, 1, { giftOutcome: (ctx) => { seen.push(ctx); return takeover; } });
    expect(result).toBe(takeover);
    expect(seen[0]).toMatchObject({ itemName: "青布", nextInv: [] });
    expect(state.inv).toEqual([item]);
  });
});

describe("COOK-6 Review 回归", () => {
  it("判官送银事实（repayFavor）结清此人送来的礼；买东西付银不算还礼", async () => {
    const { materializeFacts } = await import("../../domain/rules/effects/materializeFacts.js");
    const { applyPatches } = await import("../../domain/rules/state/applyPatches.js");
    const state = withLedger(base(50), [npcGift("老孙", 3)]);
    const settleOf = (fact) => {
      const out = materializeFacts(state, [{ id: "F1", op: "CHANGE_VITALS_SILVER", moneyDelta: -5, payee: "老孙", ...fact }], {});
      return applyPatches({ varTree: state.varTree }, out.patches).state.varTree.世界.人情[0].settled;
    };
    expect(settleOf({ repayFavor: true })).toBe(true);
    expect(settleOf({})).toBe(false);
  });

  it("同一 NPC 同刻到两封回信，回礼 id 不撞", () => {
    const letters = ["R1", "R2"].map((id) => ({ id, npcName: "老孙", arriveTime: 240, giftName: "茶叶" }));
    const goods = [{ name: "甲饼", category: "misc", quality: "白" }, { name: "乙饼", category: "misc", quality: "白" }];
    const state = base(70, { room: { name: "鱼定村", npcs: [{ name: "老孙", carriedItems: goods }], items: [] } });
    const ids = letters.map((l) => apply(state, applyPigeonReply(state, l, "谢⟦回礼:甲饼|misc⟧")).varTree.角色.老孙.飞鸽[0].giftItem.id);
    expect(new Set(ids).size).toBe(2);
  });
});
