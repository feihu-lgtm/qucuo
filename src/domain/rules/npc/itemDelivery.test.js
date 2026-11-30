import { describe, expect, it } from "vitest";
import { carryEntryOf, deliverItemChanges, keepGiftsAcrossRotation, locateRecipient, takeFromInv } from "./itemDelivery.js";
import { companionNpcEntry, stationedNpcsFor } from "../companion/companion.js";
import { residentNpcRule } from "./rules.js";
import { npcLookCard } from "./npcLookBrief.js";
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

  it("同伴收的礼在「细看」里看得到：随行与留守两种入口都带上随身", () => {
    const slot = { unlocked: true, stationed: { district: "雅江", roomId: "客栈", roomName: "客栈" }, data: { name: "铁伯", carriedItems: [] } };
    const state = { room: { name: "雅江", npcs: [] }, companionState: { imported_铁伯: slot } };
    const { changes } = deliverItemChanges(state, "铁伯", carryEntryOf(qingke, "铁伯"));
    const next = changes.companionState(state.companionState);
    const stationed = stationedNpcsFor(next, { district: "雅江", roomId: "客栈", roomName: "客栈" });
    expect(stationed).toHaveLength(1);
    const partyEntry = companionNpcEntry(next, "imported_铁伯", { party: true });
    for (const entry of [stationed[0], partyEntry]) {
      expect(npcLookCard(entry).map((l) => l.text)).toContain("  收着 半袋青稞");
      // 携物池仍不对外：切磋掉落、摸取、货架都摸不到同伴收的礼
      expect(entry.carriedItems).toEqual([]);
    }
    // 没收过礼的同伴细看里没有「收着」这一行
    expect(npcLookCard(companionNpcEntry(state.companionState, "imported_铁伯")).some((l) => l.text.includes("收着"))).toBe(false);
  });
});

describe("轮换离场不丢礼", () => {
  const fakeImported = {
    getImportedResidentNames: () => [],
    getImportedRevision: () => 0,
    listImportedForDistrict: () => [],
    getImportedForDistrict: () => [],
  };
  const world = { 编队册: {}, 据点局势: {}, tension: {}, 势力战力: {}, 人物动态: {}, 事件录: [], 驻足锁: {}, 游走册: {}, 宿敌谱: {} };
  const apply = (state, out) => ({
    ...state,
    room: out?.changes?.room ? out.changes.room(state.room) : state.room,
    varTree: out?.changes?.varTree ? out.changes.varTree(state.varTree) : state.varTree,
  });
  const run = (state, roomMap = {}) => apply(state, residentNpcRule.run(state, { importedRegistry: fakeImported, roomMap, companionState: {}, livingWorldRegistry: undefined }));
  const base = (npcs, chars) => ({
    room: { name: "黑风寨", npcs }, time: 240, questProgress: {}, flags: [],
    char: { special: { 气运: 5 } },
    varTree: { 世界: world, ...(chars ? { 角色: chars } : {}) },
  });

  it("过路人换班离场：身上收的礼寄存到账上，不随旧副本消失", () => {
    const gift = carryEntryOf(qingke, "过路的货郎", 5);
    const own = { id: "own_1", name: "破斗笠", slot: "bag" };
    const passer = { id: "p1", name: "过路的货郎", randomPasser: 3, carriedItems: [own, gift] };
    const after = run(base([passer]));
    expect(after.room.npcs.some((n) => n.name === "过路的货郎")).toBe(false);
    // 只寄存收的礼，他自己的东西不进账
    expect(after.varTree.角色["过路的货郎"].收到的礼.map((i) => i.name)).toEqual(["半袋青稞"]);
  });

  it("挪窝到别处的人不寄存：新驻地副本已接走随身物账，再寄存会回来多出一份", () => {
    const gift = carryEntryOf(qingke, "过路的货郎", 5);
    const passer = { id: "p1", name: "过路的货郎", randomPasser: 3, carriedItems: [gift] };
    // 别处缓存里已有他的新副本（礼已被玩家买回，身上没了）
    const after = run(base([passer]), { 雅江: { npcs: [{ name: "过路的货郎", carriedItems: [] }] } });
    expect(after.room.npcs.some((n) => n.name === "过路的货郎")).toBe(false);
    expect(after.varTree.角色?.["过路的货郎"]).toBeUndefined();
  });

  it("人再出现时礼还到身上、账清掉；再跑一遍不会还出第二份", () => {
    const gift = carryEntryOf(qingke, "巴桑", 5);
    const first = run(base([], { 巴桑: { 好感: 3, 收到的礼: [gift] } }));
    const basang = first.room.npcs.find((n) => n.name === "巴桑");
    expect(basang.carriedItems.filter((i) => i.id === gift.id)).toHaveLength(1);
    expect(first.varTree.角色.巴桑).toEqual({ 好感: 3 });
    const second = run({ ...first, time: first.time + 24 });
    expect(second.room.npcs.find((n) => n.name === "巴桑").carriedItems.filter((i) => i.id === gift.id)).toHaveLength(1);
  });

  it("送礼 → 离场 → 回来：礼还在，已被偷走或卖掉的不再还", () => {
    const gift = carryEntryOf(qingke, "阿旺", 1);
    const stolen = { ...carryEntryOf({ id: "it_x", name: "铜铃" }, "阿旺", 1), stolen: true };
    const gone = keepGiftsAcrossRotation({ departing: [{ name: "阿旺", carriedItems: [gift, stolen] }], present: [], ledger: {} });
    expect(gone.pending.阿旺.map((i) => i.name)).toEqual(["半袋青稞"]);
    const back = keepGiftsAcrossRotation({ departing: [], present: [{ name: "阿旺", carriedItems: [{ id: "base", name: "腰刀" }] }], ledger: { 阿旺: { 收到的礼: gone.pending.阿旺 } } });
    expect(back.npcs[0].carriedItems.map((i) => i.name)).toEqual(["腰刀", "半袋青稞"]);
    expect(back.pending.阿旺).toBeUndefined();
    // 同一拍里旧副本走、新副本到（冒险者换防）：礼直接过到新副本上
    const swap = keepGiftsAcrossRotation({ departing: [{ name: "阿旺", carriedItems: [gift] }], present: [{ name: "阿旺", carriedItems: [] }], ledger: {} });
    expect(swap.npcs[0].carriedItems.map((i) => i.name)).toEqual(["半袋青稞"]);
    expect(swap.pending).toEqual({});
  });
});
