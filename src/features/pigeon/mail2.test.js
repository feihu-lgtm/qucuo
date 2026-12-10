// MAIL-2：来信入队带 letterId / 频道 / 事由、寒暄过名额锁；有事由的兜底短信事实一字不差；
// 入箱与线程带频道；领礼按 letterId 幂等（重复点击、同一结果重放都不双领）；信箱标签。
import { describe, expect, it } from "vitest";
import { applyInboundLetter, inboundFallbackLine, queueInboundLetter } from "./inbound.js";
import { claimLetterGift } from "./logic.js";
import { contactTagsOf, letterTagOf } from "../../store/letterView.js";

const T = 24 * 10 + 1;
const always = () => 0;
const base = (world = {}, chars = {}) => ({
  time: T, room: { name: "鱼定村", npcs: [] }, char: { name: "主角", pigeons: 0 }, inv: [],
  varTree: { 世界: { 已认识人物: ["苏唐"], ...world }, 角色: { 苏唐: { 好感度: 50 }, ...chars } },
});
const apply = (state, result) => {
  const next = { ...state };
  for (const [k, v] of Object.entries(result?.changes || {})) next[k] = typeof v === "function" ? v(state[k]) : (v?.apply ? v.apply(state) : v);
  return next;
};

describe("来信入队", () => {
  it("无事由走寒暄：带 letterId、daily_bond 频道、chitchat 事由", () => {
    const out = queueInboundLetter(base(), always);
    const letter = out.changes.varTree({ 世界: {} }).世界.来信待发[0];
    expect(letter).toMatchObject({ letterId: letter.id, channel: "daily_bond", reason: "chitchat", npcName: "苏唐" });
  });
  it("当日主动信已满 2 封：寒暄不再寄", () => {
    const inbox = [{ npcName: "甲", turn: T - 30, sentAt: 24 * 10 }, { npcName: "乙", turn: T - 30, sentAt: 24 * 10 }];
    expect(queueInboundLetter(base({ 来信箱: inbox }), always)).toBeNull();
  });
});

describe("兜底与入箱", () => {
  it("有事由的信 AI 失败：只记事实行，不拼「见字如面」「亲笔」这类成句", () => {
    const line = inboundFallbackLine(base(), { npcName: "苏唐", reason: "festival", facts: { summary: "上元夜溪边放灯" } }, always);
    expect(line).toBe("苏唐来信（节令问候）。信文没能誊出。");
    expect(line).not.toMatch(/见字如面|亲笔|手印/);
  });
  it("入箱与线程都带 letterId 与频道；老信（无频道）照旧", () => {
    const s = base();
    const out = applyInboundLetter(s, { id: "L1", letterId: "L1", npcName: "苏唐", arriveTime: T, sentAt: T - 4, channel: "festival_gift", reason: "festival" }, "上元安好。", { note: false });
    const vt = out.changes.varTree(s.varTree);
    expect(vt.世界.来信箱[0]).toMatchObject({ letterId: "L1", channel: "festival_gift", reason: "festival", sentAt: T - 4 });
    expect(vt.角色.苏唐.飞鸽.at(-1)).toMatchObject({ letterId: "L1", channel: "festival_gift" });
    const old = applyInboundLetter(s, { id: "L0", npcName: "苏唐", arriveTime: T }, "安好。", { note: false }).changes.varTree(s.varTree);
    expect(old.世界.来信箱[0].channel).toBeUndefined();
  });
});

describe("领礼幂等", () => {
  const gift = { name: "桂花酒酿", quality: "绿" };
  const withGift = () => ({ ...base({}, { 苏唐: { 好感度: 70, 飞鸽: [{ dir: "recv", content: "节礼", turn: T, letterId: "L9", giftItem: gift, giftClaimed: false }] } }) });
  it("领一次：礼入包带 fromLetter、记已领；再点提示没有待领的礼", () => {
    const s0 = withGift();
    const s1 = apply(s0, claimLetterGift(s0, "苏唐", 0));
    expect(s1.inv).toEqual([{ ...gift, equipped: false, fromLetter: "L9" }]);
    expect(s1.varTree.角色.苏唐.飞鸽[0].giftClaimed).toBe(true);
    expect(claimLetterGift(s1, "苏唐", 0).changes).toBeUndefined();
  });
  it("同一次领取结果被重放（排队重放 / 回滚后再落）：包里只有一件", () => {
    const s0 = withGift();
    const result = claimLetterGift(s0, "苏唐", 0);
    const s2 = apply(apply(s0, result), result);
    expect(s2.inv.filter((it) => it.fromLetter === "L9")).toHaveLength(1);
  });
});

describe("信箱标签", () => {
  it("寒暄不标；事由标签按名额类区分；联系人取未读里优先级最高者", () => {
    expect(letterTagOf({ npcName: "甲" })).toBeNull();
    expect(letterTagOf({ reason: "urgent" })).toEqual({ label: "急报", tone: "urgent" });
    expect(letterTagOf({ reason: "invite", channel: "quest_invite" })).toEqual({ label: "邀约", tone: "affairs" });
    const vt = { 世界: { 来信箱: [
      { npcName: "苏唐", reason: "festival", read: false }, { npcName: "苏唐", reason: "side_nudge", read: false },
      { npcName: "老孙", reason: "urgent", read: true },
    ] } };
    expect(contactTagsOf(vt)).toEqual({ 苏唐: { label: "支线催办", tone: "affairs" } });
  });
});
