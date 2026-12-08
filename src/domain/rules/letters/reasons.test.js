// MAIL-2 事由队列：名额锁（主动 ≤2、合计 ≤4、急报丧讯另计 ≤2、同人 ≤1）、同人合并、信件记忆去重、老信兼容。
import { describe, expect, it } from "vitest";
import { LETTER_QUOTA, letterChannelOf, pickLetters, quotaUsedOn, reasonKeyFresh } from "./reasons.js";

const c = (npcName, reason, reasonKey = `${reason}:${npcName}`, extra = {}) => ({ npcName, reason, reasonKey, facts: {}, ...extra });
const day = 10;

describe("pickLetters", () => {
  it("主动信每日至多 2 封；事务信先占且与主动信合计至多 4 封", () => {
    const out = pickLetters([
      c("甲", "chitchat"), c("乙", "festival"), c("丙", "rumor"),
      c("丁", "side_nudge"), c("戊", "invite"), c("己", "date_confirm"),
    ], { varTree: {}, day });
    const reasons = out.map((l) => l.reason);
    expect(reasons.filter((r) => ["invite", "date_confirm", "side_nudge"].includes(r))).toHaveLength(3);
    expect(reasons.filter((r) => ["chitchat", "festival", "rumor"].includes(r))).toHaveLength(1);
    expect(out).toHaveLength(LETTER_QUOTA.total);
  });
  it("急报与丧讯另计至多 2 封，不占主动 / 事务名额", () => {
    const out = pickLetters([c("甲", "urgent"), c("乙", "obituary"), c("丙", "urgent"), c("丁", "chitchat"), c("戊", "festival")], { varTree: {}, day });
    expect(out.filter((l) => l.reason === "urgent" || l.reason === "obituary")).toHaveLength(2);
    expect(out.filter((l) => l.reason === "chitchat" || l.reason === "festival")).toHaveLength(2);
  });
  it("同日同人只寄一封：多个事由合并，频道取优先级最高者、段落按优先级", () => {
    const [letter, ...rest] = pickLetters([c("苏唐", "festival"), c("苏唐", "side_nudge"), c("苏唐", "chitchat")], { varTree: {}, day });
    expect(rest).toEqual([]);
    expect(letter).toMatchObject({ npcName: "苏唐", reason: "side_nudge", channel: "quest_nudge" });
    expect(letter.parts.map((p) => p.reason)).toEqual(["side_nudge", "festival", "chitchat"]);
  });
  it("当日已寄过的名额与人都扣除；信件记忆里的 reasonKey 不再寄（带冷却的到期可再寄）", () => {
    const varTree = { 世界: {
      来信箱: [{ npcName: "甲", reason: "festival", sentAt: day * 24 + 1 }, { npcName: "乙", sentAt: day * 24 + 2 }],
      信件记忆: { "festival:丙": day - 1, "menu:丁": day - 20 },
    } };
    expect(quotaUsedOn(varTree, day)).toMatchObject({ active: 2, affairs: 0 });
    const out = pickLetters([c("甲", "side_nudge"), c("丙", "festival"), c("丁", "menu", "menu:丁", { coolDays: 15 }), c("戊", "chitchat")], { varTree, day });
    expect(out.map((l) => l.npcName)).toEqual([]);
    expect(reasonKeyFresh(varTree, "menu:丁", day, 15)).toBe(true);
    expect(reasonKeyFresh(varTree, "festival:丙", day)).toBe(false);
  });
  it("老信无 channel / reason 视作 daily_bond 寒暄", () => {
    expect(letterChannelOf({ npcName: "甲" })).toEqual({ reason: "chitchat", channel: "daily_bond", quota: "active" });
    expect(letterChannelOf({ reason: "urgent" })).toEqual({ reason: "urgent", channel: "world_event", quota: "urgent" });
  });
});
