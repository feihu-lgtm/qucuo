import { describe, expect, it } from "vitest";
import { TALK_WARMTH_DAILY, warmTalkAffection } from "./talkWarmth.js";

const room = { npcs: [{ name: "老孙" }, { name: "雪豹", beast: true }, { name: "鱼丽" }] };
const run = (over = {}) => warmTalkAffection({ isTalk: true, talkTarget: "老孙", room, p: {}, time: 30, varTree: { 角色: { 老孙: { 好感度: 10 } } }, ...over });

describe("自然对话也涨好感", () => {
  it("回应你的人 +1，记当日次数", () => {
    const res = run();
    const tree = res.changes.varTree({ 角色: { 老孙: { 好感度: 10 } } });
    expect(tree.角色.老孙.好感度).toBe(11);
    expect(tree.世界.交谈暖意.counts.老孙).toBe(1);
    expect(res.logs[0].text).toBe("  💗 老孙 好感度 +1（10 → 11）");
  });

  it("非交谈回合、兽类、生气中、判官已结算人情、当日到顶都不涨", () => {
    expect(run({ isTalk: false })).toBeNull();
    expect(run({ talkTarget: "雪豹" })).toBeNull();
    expect(run({ varTree: { 角色: { 老孙: { 好感度: 10, 生气状态: { active: true } } } } })).toBeNull();
    expect(run({ judgeVerdict: { facts: [{ op: "MUTATE_SOCIAL", npc: "老孙" }] } })).toBeNull();
    expect(run({ varTree: { 角色: { 老孙: { 好感度: 10 } }, 世界: { 交谈暖意: { day: 1, counts: { 老孙: TALK_WARMTH_DAILY } } } } })).toBeNull();
  });

  it("同时回应的几个人各 +1", () => {
    const res = run({ derivedRespondedNpcs: ["鱼丽"] });
    expect(res.logs.map((l) => l.text.split(" ")[3])).toEqual(["老孙", "鱼丽"]);
  });
});
