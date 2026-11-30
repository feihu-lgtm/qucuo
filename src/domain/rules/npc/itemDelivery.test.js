import { describe, expect, it } from "vitest";
import { carryEntryOf, deliverItemChanges, locateRecipient, takeFromInv } from "./itemDelivery.js";
import { giftNpc } from "../../../features/npc/exchange.js";

const qingke = { id: "it_qk", name: "半袋青稞", category: "misc", quality: "白" };

describe("物件交付：送出去的东西真的到对方手上", () => {
  it("杂物进 bag 槽、装备进 equipment 槽，去掉玩家背包状态", () => {
    expect(carryEntryOf(qingke, "鱼丽")).toMatchObject({ id: "it_qk", slot: "bag", equipped: false });
    expect(carryEntryOf({ name: "鱼定枪", category: "weapon", equipped: true }, "鱼丽", 9)).toMatchObject({ slot: "equipment", equipped: false, id: "gift_鱼丽_鱼定枪_9" });
  });

  it("按顺序找去处：在场 → 同伴 → 别处驻场 → 游走册 → 账上记一笔", () => {
    const base = { room: { name: "雅江", npcs: [{ name: "甲" }] }, roomCache: { 广汉: { npcs: [{ name: "乙" }] } }, varTree: { 世界: { 游走册: { 丙: { at: "锦官城" } } } } };
    expect(locateRecipient(base, "甲").kind).toBe("room");
    expect(locateRecipient(base, "乙")).toEqual({ kind: "roomCache", district: "广汉" });
    expect(locateRecipient(base, "丙").kind).toBe("wander");
    expect(locateRecipient(base, "丁").kind).toBe("ledger");
  });

  it("游走冒险者收礼写进随身快照，日后现身时随身带着", () => {
    const state = { room: { name: "雅江", npcs: [] }, varTree: { 世界: { 游走册: { 李逍遥: { at: "锦官城", carrySnapshot: [] } } } } };
    const { changes } = deliverItemChanges(state, "李逍遥", carryEntryOf(qingke, "李逍遥"));
    expect(changes.varTree(state.varTree).世界.游走册.李逍遥.carrySnapshot).toEqual([expect.objectContaining({ name: "半袋青稞" })]);
  });

  it("背包摘物按 id 优先，同名两件不错拿", () => {
    const inv = [{ id: "a", name: "药" }, { id: "b", name: "药" }];
    expect(takeFromInv(inv, { id: "b", name: "药" }).nextInv).toEqual([{ id: "a", name: "药" }]);
    expect(takeFromInv(inv, "没有的东西")).toBeNull();
  });

  it("当面送杂物：背包扣掉，对方随身多出这件（此前直接消失）", () => {
    const state = {
      inv: [qingke], char: { special: {} }, flags: [], questProgress: {}, time: 3,
      room: { name: "鱼定村", npcs: [{ name: "鱼丽", carriedItems: [] }] },
      varTree: { 角色: { 鱼丽: { 好感度: 20 } }, 世界: {} },
    };
    const result = giftNpc(state, state.room.npcs[0], qingke, 3);
    expect(result.changes.inv).toEqual([]);
    expect(result.changes.room(state.room).npcs[0].carriedItems).toEqual([expect.objectContaining({ id: "it_qk", name: "半袋青稞", slot: "bag" })]);
    expect(result.logs.map((l) => l.text)).toContain("  「半袋青稞」已交到鱼丽手上。");
  });
});

describe("审查三修", () => {
  it("每日摊货记号不随礼带过去——送回摊主的东西次日不被当过期货清掉", () => {
    const entry = carryEntryOf({ id: "d1", name: "糖葫芦", category: "food", dailyShop: "2026-12-01" }, "摊主");
    expect(entry.dailyShop).toBeUndefined();
  });

  it("留守的同伴也收得到礼：写进他的同伴槽随身，不落到账上", () => {
    const slot = { unlocked: true, stationed: { roomName: "客栈" }, data: { name: "铁伯", carriedItems: [] } };
    const state = { room: { name: "雅江", npcs: [] }, companionState: { imported_铁伯: slot } };
    const where = locateRecipient(state, "铁伯");
    expect(where).toEqual({ kind: "companion", key: "imported_铁伯" });
    const { changes } = deliverItemChanges(state, "铁伯", carryEntryOf(qingke, "铁伯"));
    expect(changes.companionState(state.companionState).imported_铁伯.data.carriedItems.map((i) => i.name)).toEqual(["半袋青稞"]);
    // 留守状态原样保留
    expect(changes.companionState(state.companionState).imported_铁伯.stationed).toEqual({ roomName: "客栈" });
  });
});
