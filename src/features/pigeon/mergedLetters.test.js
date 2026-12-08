// PR #967 Review（合入 #965 后）：合信送达部分逐个记 reasonKey、不重复领礼；带应答的邀约不并进别的事由当头的信。
import { describe, expect, it, vi } from "vitest";

let CANDIDATES = [];
vi.mock("../../domain/rules/letters/reasons.js", async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, collectLetterReasons: () => CANDIDATES };
});
const { applyInboundLetter, deliverableParts, queueInboundLetter } = await import("./inbound.js");
const { inviteAnswerableOf } = await import("../../store/letterView.js");

const DAY = 24;
const SACHET = { name: "贴身百花香囊", category: "accessory", quality: "紫" };
const invite = { npcName: "燕绾烟", reason: "invite", reasonKey: "invite:q_yan:1", facts: { summary: "想请你同办「古道会密匙」" }, meta: { questId: "q_yan", invite: true, place: { district: "锦官城" }, variant: {} } };
const nightDate = { npcName: "燕绾烟", reason: "date_confirm", reasonKey: "night:燕绾烟:9", facts: { summary: "今夜月下候你" }, giftItem: SACHET };
const obituary = { npcName: "燕绾烟", reason: "obituary", reasonKey: "obit:老掌柜", facts: { summary: "老掌柜昨夜走了" } };
const st = (time, world = {}) => ({
  time, room: { name: "锦官城", npcs: [] }, char: { name: "主角" }, inv: [], companionState: {}, questProgress: {},
  varTree: { 世界: { 已认识人物: ["燕绾烟"], ...world }, 角色: { 燕绾烟: { 好感度: 70 } } },
});
const queueAndLand = (s) => {
  const out = queueInboundLetter(s, () => 0.99);
  if (!out) return { s, letter: null };
  const vt = out.changes.varTree(s.varTree);
  const letter = vt.世界.来信待发.at(-1);
  const s2 = { ...s, varTree: { ...vt, 世界: { ...vt.世界, 来信待发: [] } } };
  const landed = applyInboundLetter(s2, { ...letter, arriveTime: s.time + 2 }, "（正文）", { note: false, ...(letter.giftItem ? { giftItem: letter.giftItem } : {}) }).changes.varTree(s2.varTree);
  return { s: { ...s2, varTree: landed }, letter };
};

describe("合信送达部分逐个记 reasonKey", () => {
  it("邀约吸收夜约信：两部分都送达、两个 reasonKey 都记；次日夜约信不再寄、不出第二份香囊", () => {
    CANDIDATES = [nightDate, invite];
    const day1 = queueAndLand(st(10 * DAY + 1));
    expect(day1.letter).toMatchObject({ reason: "invite", giftItem: SACHET, meta: { questId: "q_yan" } });
    expect(day1.letter.reasonKeys.sort()).toEqual(["invite:q_yan:1", "night:燕绾烟:9"]);
    expect(day1.s.varTree.世界.信件记忆).toMatchObject({ "invite:q_yan:1": 10, "night:燕绾烟:9": 10 });
    const next = { ...day1.s, time: 11 * DAY + 1 };
    const day2 = queueInboundLetter(next, () => 0.99);
    const sachets = day2 ? (day2.changes.varTree(next.varTree).世界.来信待发 || []).filter((l) => l.giftItem?.name === SACHET.name) : [];
    expect(sachets).toHaveLength(0);
  });
  it("独占位冲突的部分留待后信：两份赠礼只送头一份，另一份不记 reasonKey", () => {
    const giftA = { ...nightDate, reason: "festival", reasonKey: "fest:a", giftItem: { name: "节礼甲" } };
    const giftB = { ...nightDate, reason: "menu", reasonKey: "menu:b", giftItem: { name: "趣礼乙" } };
    expect(deliverableParts([giftA, giftB]).map((p) => p.reasonKey)).toEqual(["fest:a"]);
  });
});

describe("带应答的邀约不并进别的事由当头的信", () => {
  it("讣告当头：邀约留待后信；讣告信不提邀约；次日邀约单独寄到、带元信息、能答", () => {
    CANDIDATES = [obituary, invite];
    const day1 = queueAndLand(st(10 * DAY + 1));
    expect(day1.letter.reason).toBe("obituary");
    expect(day1.letter.meta).toBeUndefined();
    expect(day1.letter.facts.summary).not.toContain("古道会密匙");
    expect(day1.letter.reasonKeys).toEqual(["obit:老掌柜"]);
    const day2 = queueAndLand({ ...day1.s, time: 11 * DAY + 1 });
    expect(day2.letter).toMatchObject({ reason: "invite", meta: { invite: true, questId: "q_yan" } });
    const landedInvite = day2.s.varTree.世界.来信箱.find((l) => l.letterId === day2.letter.letterId);
    expect(inviteAnswerableOf(day2.s.varTree, { letterId: landedInvite.letterId, reason: "invite" }, day2.s.time)).toBe(true);
  });
  it("任何落地来信：正文提了邀约就必有邀约元信息与 invite 事由（可答）", () => {
    for (const cands of [[obituary, invite], [nightDate, invite], [invite], [{ ...obituary, reason: "urgent" }, invite]]) {
      CANDIDATES = cands;
      let s = st(10 * DAY + 1);
      for (let d = 0; d < 3; d += 1) {
        const r = queueAndLand({ ...s, time: (10 + d) * DAY + 1 });
        s = r.s;
      }
      for (const l of s.varTree.世界.来信箱 || []) {
        if (String(l.facts?.summary || "").includes("古道会密匙")) {
          expect(l.reason).toBe("invite");
          expect(l.meta?.invite).toBe(true);
        }
      }
    }
  });
});
