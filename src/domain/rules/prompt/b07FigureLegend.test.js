// B07：来信提示词具名人物身份标注——「鱼丽」不得再被当一条鱼
import { describe, it, expect } from "vitest";
import { figureIdentityLegend } from "./calls/sideCalls.js";
import { ADVENTURER_POOL } from "../../data/dungeon/adventurers.js";

describe("B07 具名人物身份对照", () => {
  it("事实文本提到的已认识人物逐一带身份标注（鱼丽=人物不是鱼）", () => {
    const yu = ADVENTURER_POOL.find((a) => a.name === "鱼丽");
    const state = { varTree: { 世界: { 已认识人物: ["鱼丽", "张商人"] } } };
    const legend = figureIdentityLegend("那日鱼丽在雅江与人动了手", state);
    expect(legend).toContain("鱼丽（人物");
    expect(legend).toContain("不是物件/鱼虫/牲口");
    expect(legend).toContain("用对人称");
    // 文本没提到的张商人不入表
    expect(legend).not.toContain("张商人");
    if (yu?.gender) expect(legend).toContain(yu.gender);
  });
  it("兽类与查无实据者不标人物——雪豹/合成龙套不入表", () => {
    const state = { varTree: { 世界: { 已认识人物: ["雪豹", "鱼丽"] } } };
    // 雪豹不在池子名册 lookup 内（兽类同伴）——宁可不提也不错标人物
    const legend = figureIdentityLegend("雪豹扑过去时鱼丽正在场", state);
    expect(legend).not.toContain("雪豹（人物");
    expect(legend).toContain("鱼丽（人物");
  });
  it("无具名人物或空文本零注入", () => {
    const state = { varTree: { 世界: { 已认识人物: ["鱼丽"] } } };
    expect(figureIdentityLegend("今日天气晴好", state)).toBe("");
    expect(figureIdentityLegend("", state)).toBe("");
    expect(figureIdentityLegend("鱼丽来了", { varTree: {} })).toBe("");
  });
});
