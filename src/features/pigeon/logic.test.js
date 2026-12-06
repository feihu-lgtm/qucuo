import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getRngState, setRngState, setSeed } from "../../utils/rng.js";
import {
  applyPigeonReply,
  buyPigeon,
  collectPigeons,
  failPigeonReply,
  pigeonDelayShichen,
  processPigeons,
  recordPigeonNpcLocations,
  sendPigeonLetter,
  retryPigeonReply,
  claimLetterGift,
  markLettersReadFrom,
} from "./logic.js";

let previousRngState;

beforeEach(() => {
  previousRngState = getRngState();
});

afterEach(() => {
  setRngState(previousRngState);
});

const makeState = (overrides = {}) => ({
  char: { name: "少侠", money: 50, pigeons: 1 },
  flags: [],
  inv: [{ name: "礼物", category: "misc" }],
  room: { name: "鱼定村", npcs: [] },
  time: 0,
  varTree: { 角色: {}, 世界: {} },
  ...overrides,
});

describe("pigeon send logic", () => {
  it("sends a letter, consumes a pigeon, queues its arrival, and registers its fact", () => {
    const state = makeState({
      time: 4,
      varTree: { 角色: { 商人: { 所在地: "鱼定村" } }, 世界: {} },
    });
    const result = sendPigeonLetter(state, "商人", "  请回信  ");
    const nextVarTree = result.changes.varTree(state.varTree);

    expect(result.sent).toBe(true);
    expect(result.changes.char(state.char)).toEqual({ ...state.char, pigeons: 0 });
    expect(result.changes.time).toBe(5);
    expect(nextVarTree.角色.商人.飞鸽).toEqual([
      { dir: "send", content: "请回信", turn: 4, gift: undefined },
    ]);
    expect(nextVarTree.世界.飞鸽待回).toEqual([
      {
        id: "letter_send_商人_4",
        npcName: "商人",
        sentContent: "请回信",
        arriveTime: 6,
        npcLoc: "鱼定村",
        channel: "pigeon",
        giftName: null,
      },
    ]);
    expect(nextVarTree.世界.知识领域.事实.letter_send_商人_4).toMatchObject({
      标签: "飞鸽传书",
      知晓者: { 商人: { 途径: "亲历", 得知回合: 4 } },
    });
    expect(result.logs.map((entry) => entry.text)).toEqual([
      "> 飞鸽传书 致「商人」 请回信",
      "  🕊 信鸽已放飞，往「鱼定村」，约 1 个时辰后当有回音。",
    ]);
    expect(result.note).toMatchObject({
      owner: [{ name: "商人", via: "亲历" }],
      source: "pigeon",
    });
  });

  it("preserves recipient, content, and pigeon-count refusals", () => {
    const state = makeState();
    expect(sendPigeonLetter(state, null, "请回信")).toEqual({
      logs: [{ t: "sys", text: "  未指定收信之人。" }],
    });
    expect(sendPigeonLetter(state, "商人", "  ")).toEqual({
      logs: [{ t: "sys", text: "  信笺空空，无从落笔。" }],
    });
    expect(sendPigeonLetter(makeState({ char: { pigeons: 0 } }), "商人", "请回信")).toEqual({
      logs: [{ t: "sys", text: "  你手头没有信鸽——去驿站买鸽子，或直接到驿站寄信。" }],
    });
  });

  it("removes a post-station gift from inventory without consuming a pigeon", () => {
    const state = makeState();
    const result = sendPigeonLetter(state, "商人", "请收下", { channel: "postgift", gift: "礼物" });

    expect(result.changes.inv(state.inv)).toEqual([]);
    expect(result.changes).not.toHaveProperty("char");
    expect(result.logs[0].text).toBe("> 驿站送礼 致「商人」 请收下（附礼 礼物）");
  });

  it("calculates the arrival delay and processes the letter only when its time is reached", () => {
    const state = makeState({ time: 8 });
    expect(pigeonDelayShichen(state, "陌生人")).toEqual({ delay: 1, loc: "鱼定村" });
    const result = sendPigeonLetter(state, "陌生人", "回信");
    const nextVarTree = result.changes.varTree(state.varTree);
    const letter = nextVarTree.世界.飞鸽待回[0];

    expect(processPigeons({ ...state, time: letter.arriveTime - 1, varTree: nextVarTree })).toEqual([]);
    expect(processPigeons({ ...state, time: letter.arriveTime, varTree: nextVarTree })).toEqual([letter]);
  });

  it("records the last known location of NPCs without replacing unrelated state", () => {
    const state = makeState({
      room: { name: "鱼定村", npcs: [{ name: "商人" }] },
      varTree: { 角色: {}, 世界: { 保留: true } },
    });
    const result = recordPigeonNpcLocations(state);
    const next = result.changes.varTree(state.varTree);

    expect(next.角色.商人.所在地).toBe("鱼定村");
    expect(next.世界).toEqual({ 保留: true });
    expect(recordPigeonNpcLocations({ ...state, varTree: next })).toEqual({});
  });
});

describe("pigeon purchase and collection logic", () => {
  it("buys pigeons only when the player has enough money", () => {
    expect(buyPigeon(makeState({ char: { money: 20, pigeons: 2 } }), 2, 12)).toEqual({
      logs: [{ t: "sys", text: "  银两不够，买不起这些鸽子。" }],
    });
    const result = buyPigeon(makeState({ char: { money: 30, pigeons: 2 } }), 2, 12);
    expect(result.changes.char({ money: 30, pigeons: 2 })).toEqual({ money: 6, pigeons: 4 });
  });

  it("collects pigeons once per day and preserves flags for other systems", () => {
    const state = makeState({ char: { pigeons: 1 }, flags: ["other_flag", "pigeon_collected_day_2"] });
    expect(collectPigeons(state, { qty: 3, dayIdx: 2 })).toEqual({});
    const result = collectPigeons(state, { qty: 3, dayIdx: 3 });
    expect(result.changes.char(state.char)).toEqual({ pigeons: 4 });
    expect(result.changes.flags(state.flags)).toEqual(["pigeon_collected_day_3", "other_flag"]);
  });
});

describe("pigeon reply logic", () => {
  it("keeps old in-flight save entries processable and completes their reply", () => {
    const legacyLetter = {
      id: "legacy-letter",
      npcName: "商人",
      sentContent: "请回信",
      arriveTime: 2,
      npcLoc: "鱼定村",
    };
    const state = makeState({
      time: 2,
      varTree: { 角色: { 商人: { 好感度: 10, 飞鸽: [] } }, 世界: { 飞鸽待回: [legacyLetter] } },
    });
    expect(processPigeons(state)).toEqual([legacyLetter]);

    const result = applyPigeonReply(state, legacyLetter, "我已收到。⟦好感+2⟧");
    const next = result.changes.varTree(state.varTree);
    expect(next.角色.商人).toMatchObject({
      好感度: 12,
      飞鸽: [{ dir: "reply", content: "我已收到。", turn: 2 }],
    });
    expect(next.世界.飞鸽待回).toEqual([]);
    expect(next.世界.知识领域.事实.letter_reply_商人_2).toBeDefined();
  });

  it("grants eligible return gifts with seeded quality and removes delivered letters", () => {
    setSeed(7);
    const letter = {
      id: "gift-letter",
      npcName: "商人",
      sentContent: "礼物请收下",
      arriveTime: 6,
      channel: "postgift",
      giftName: "茶叶",
    };
    const state = makeState({
      time: 6,
      inv: [],
      room: { name: "鱼定村", npcs: [{ name: "商人", carriedItems: [{ name: "念珠", category: "misc", quality: "白", slot: "bag" }] }] },
      varTree: { 角色: { 商人: { 好感度: 49, 飞鸽: [] } }, 世界: { 飞鸽待回: [letter] } },
    });
    const result = applyPigeonReply(state, letter, "多谢厚意。⟦好感+2⟧⟦回礼:念珠|misc⟧");
    const next = result.changes.varTree(state.varTree);

    // 回礼挂在回信上待领取，不再直接塞进背包
    expect(result.changes.inv).toBeUndefined();
    expect(next.角色.商人).toMatchObject({ 好感度: 51, 飞鸽: [{ gift: "念珠", giftClaimed: false }] });
    expect(next.角色.商人.飞鸽[0].giftItem).toMatchObject({ name: "念珠", category: "misc", quality: "白" });
    expect(next.世界.人情).toMatchObject([{ from: "商人", to: "玩家", kind: "gift", source: "returnGift", item: "念珠", settled: true }]);
    expect(result.changes.room(state.room).npcs[0].carriedItems[0]).toMatchObject({ name: "念珠", dropped: true });
    expect(next.世界.飞鸽待回).toEqual([]);
    expect(result.logs.at(-1).text).toContain("到书信里领取");

    const claimState = makeState({ inv: [], varTree: next });
    const claimed = claimLetterGift(claimState, "商人", 0);
    expect(claimed.changes.inv([])[0]).toMatchObject({ name: "念珠", equipped: false });
    expect(claimed.changes.varTree(next).角色.商人.飞鸽[0].giftClaimed).toBe(true);
    const again = claimLetterGift(makeState({ varTree: claimed.changes.varTree(next) }), "商人", 0);
    expect(again.changes).toBeUndefined();
  });

  it("removes a letter and logs a lost-mail result when AI generation fails", () => {
    const letter = { id: "failed-letter", npcName: "商人" };
    const result = failPigeonReply(
      makeState({ varTree: { 角色: {}, 世界: { 飞鸽待回: [letter] } } }),
      letter,
    );
    expect(result.changes.varTree({ 角色: {}, 世界: { 飞鸽待回: [letter] } }).世界.飞鸽待回).toEqual([]);
    expect(result.logs).toEqual([
      { t: "sys", text: "  （寄往商人的信鸽半途迷了路，这封回信终未送达。）" },
    ]);
  });
});

describe("书信附礼真的送到", () => {
  const tea = { id: "it_tea", name: "青城雀舌", category: "misc", quality: "绿", desc: "嫩芽" };

  it("飞鸽附礼也扣背包，礼物随信在途", () => {
    const state = makeState({ time: 4, inv: [tea, "半袋青稞"], char: { pigeons: 2 }, varTree: { 角色: {}, 世界: {} } });
    const result = sendPigeonLetter(state, "鱼丽", "托鸽子捎点茶给你", { channel: "pigeon", gift: tea });
    expect(result.sent).toBe(true);
    expect(result.changes.inv(state.inv)).toEqual(["半袋青稞"]);
    const tree = result.changes.varTree(state.varTree);
    expect(tree.世界.飞鸽待回[0].giftItem).toMatchObject({ id: "it_tea", name: "青城雀舌", slot: "bag" });
    expect(tree.角色.鱼丽.飞鸽[0]).toMatchObject({ dir: "send", gift: "青城雀舌" });
  });

  it("要附的礼不在包袱里就不寄", () => {
    const state = makeState({ inv: [], char: { pigeons: 2 }, varTree: { 角色: {}, 世界: {} } });
    expect(sendPigeonLetter(state, "鱼丽", "信", { gift: tea }).sent).toBeUndefined();
  });

  it("回信落地时附礼交到别处驻场的收信人随身（roomCache）", () => {
    const letter = { id: "L", npcName: "鱼丽", arriveTime: 8, channel: "pigeon", giftName: "青城雀舌", giftItem: { ...tea, slot: "bag" } };
    const state = makeState({
      time: 8,
      room: { name: "雅江", npcs: [] },
      roomCache: { 鱼定村: { npcs: [{ name: "鱼丽", carriedItems: [] }] } },
      varTree: { 角色: { 鱼丽: { 好感度: 20, 飞鸽: [] } }, 世界: { 飞鸽待回: [letter] } },
    });
    const result = applyPigeonReply(state, letter, "茶收到了");
    const cache = result.changes.roomCache(state.roomCache);
    expect(cache.鱼定村.npcs[0].carriedItems).toEqual([expect.objectContaining({ id: "it_tea", name: "青城雀舌" })]);
    expect(result.logs.at(-1).text).toContain("已交到鱼丽手上");
  });

  it("回信的鸽子迷路，去信附的礼照样交付", () => {
    const letter = { id: "L2", npcName: "雪豹", giftItem: { ...tea } };
    const state = makeState({ room: { name: "鱼定村", npcs: [{ name: "雪豹", carriedItems: [] }] }, varTree: { 角色: {}, 世界: { 飞鸽待回: [letter] } } });
    const result = failPigeonReply(state, letter);
    expect(result.changes.room(state.room).npcs[0].carriedItems).toHaveLength(1);
  });

  it("按人已读：只清这位联系人的未读", () => {
    const state = makeState({ varTree: { 世界: { 来信箱: [{ id: 1, npcName: "鱼丽", read: false }, { id: 2, npcName: "梅朵", read: false }] } } });
    const tree = markLettersReadFrom(state, "鱼丽").changes.varTree(state.varTree);
    expect(tree.世界.来信箱.map((l) => l.read)).toEqual([true, false]);
  });
});

describe("夜班急修：回信超时重试不丢信", () => {
  const letter = { id: "L1", npcName: "才旦", arriveTime: 10, npcLoc: "天都镇", channel: "pigeon" };
  const baseState = (over = {}) => ({
    time: 12,
    room: { name: "天都镇", npcs: [] },
    char: { name: "主角" },
    varTree: { 世界: { 飞鸽待回: [{ ...letter, ...over }] }, 角色: {} },
  });

  it("①首次超时→retryPigeonReply 不删信、attempts+1、nextRetryTime 延时", () => {
    const state = baseState();
    const r = retryPigeonReply(state, letter);
    const vt = r.changes.varTree(state.varTree);
    const kept = vt.世界.飞鸽待回.find((l) => l.id === "L1");
    expect(kept).toBeTruthy();
    expect(kept.attempts).toBe(1);
    expect(kept.nextRetryTime).toBe(14);
    // nextRetryTime 前 processPigeons 不重复触发；到点后重新到期
    expect(processPigeons({ ...state, time: 13, varTree: vt })).toHaveLength(0);
    expect(processPigeons({ ...state, time: 14, varTree: vt })).toHaveLength(1);
  });

  it("②三次连败→failPigeonReply 兜底迷路删信", () => {
    const state = baseState({ attempts: 2 });
    const r = failPigeonReply(state, { ...letter, attempts: 2 });
    const vt = r.changes.varTree(state.varTree);
    expect(vt.世界.飞鸽待回).toHaveLength(0);
    expect(r.logs[0].text).toContain("迷了路");
  });

  it("无 nextRetryTime 的旧形状信件照常到期", () => {
    expect(processPigeons(baseState())).toHaveLength(1);
  });
});

describe("Review 修：兽类不通书信系统级拒信", () => {
  it("寄信给 beast NPC 不耗鸽不入队，直接拒信", () => {
    const state = {
      time: 10,
      room: { name: "鱼定村", npcs: [{ name: "测试兽", beast: true }] },
      char: { name: "主角", pigeons: 2 },
      inv: [],
      varTree: { 世界: {}, 角色: {} },
    };
    const r = sendPigeonLetter(state, "测试兽", "你好");
    expect(r.sent).toBeFalsy();
    expect(r.logs[0].text).toContain("禽兽");
    expect(r.changes).toBeUndefined();
  });
});

describe("任务证物不能随信寄走", () => {
  const prop = { id: "q1", name: "三转青霜散", category: "misc", quality: "蓝" };
  const plain = { id: "p1", name: "青稞饼", category: "food", quality: "白" };
  const base = (questProgress) => ({
    time: 10, inv: [prop, plain], char: { pigeons: 3, money: 999 }, flags: ["quest_tangs3_fetch"],
    varTree: { 角色: { 柳青鸢: { 好感度: 50 } }, 世界: {} }, room: { name: "天都镇", npcs: [] }, questProgress,
  });
  const active = { tangmen_s3_qingchengjiuzhen: { status: "active", currentStageIndex: 1 } };

  it.each(["pigeon", "postgift"])("%s：进行中任务要交的药附不出去——不扣包、不耗鸽、不记在途", (channel) => {
    const result = sendPigeonLetter(base(active), "柳青鸢", "见字如面", { channel, gift: prop });
    expect(result.changes).toBeUndefined();
    expect(result.logs[0].text).toContain("不能随信寄走");
  });

  it("按名字附礼同样拦下", () => {
    const result = sendPigeonLetter(base(active), "柳青鸢", "见字如面", { channel: "postgift", gift: "三转青霜散" });
    expect(result.changes).toBeUndefined();
  });

  it("同一包袱里的寻常物照寄；任务不在进行时这副药也能寄", () => {
    expect(sendPigeonLetter(base(active), "柳青鸢", "见字如面", { channel: "postgift", gift: plain }).changes.inv).toBeTypeOf("function");
    expect(sendPigeonLetter(base({}), "柳青鸢", "见字如面", { channel: "postgift", gift: prop }).changes.inv).toBeTypeOf("function");
  });
});

describe("来信捎礼是能用的真东西", () => {
  it("掷到兵器护甲时是实例化后的物件：与 makeNamedItem 同攻防，不是物件志空壳", async () => {
    const { rollInboundGift } = await import("./inbound.js");
    const { makeNamedItem } = await import("../../domain/data/items/catalog.js");
    const state = { time: 5, varTree: { 角色: { 老孙: { 好感度: 80 } } } };
    let seen = 0;
    for (let pickAt = 0; pickAt < 1; pickAt += 0.01) {
      const rolls = [0, pickAt];
      const gift = rollInboundGift(state, "老孙", () => rolls.shift() ?? 0);
      if (!gift || !["weapon", "armor"].includes(gift.category)) continue;
      const real = makeNamedItem(gift.name);
      seen += 1;
      expect(gift.atk ?? 0).toBe(real.atk ?? 0);
      expect(gift.def ?? 0).toBe(real.def ?? 0);
      expect((gift.atk ?? 0) + (gift.def ?? 0)).toBeGreaterThan(0);
    }
    expect(seen).toBeGreaterThan(0);
  });
});
