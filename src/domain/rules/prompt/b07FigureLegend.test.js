// B07：来信提示词具名人物身份标注——「鱼丽」不得再被当一条鱼
import { describe, it, expect } from "vitest";
import { figureIdentityLegend } from "./calls/sideCalls.js";
import { ADVENTURER_POOL } from "../../data/adventurers/adventurers.js";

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
  it("兽类按兽标注不误标人物；化形人形按人写", () => {
    const state = { varTree: { 世界: { 已认识人物: ["雪豹", "鱼丽"] } }, companionState: {} };
    const legend = figureIdentityLegend("雪豹扑过去时鱼丽正在场", state);
    expect(legend).not.toContain("雪豹（人物");
    expect(legend).toContain("鱼丽（人物");
    // 雪豹化形为人形后按人写
    const human = figureIdentityLegend("雪豹扑过去时鱼丽正在场", { ...state, companionState: { snowLeopard: { unlocked: true, form: "human" } } });
    expect(human).toContain("白栖雪");
    expect(human).toContain("按人物写");
  });
  it("人名（白栖雪/夏明珠）直接命中也标注——化形后书信只用人名", () => {
    const state = { varTree: { 世界: { 已认识人物: ["雪豹"] } }, companionState: { snowLeopard: { unlocked: true, form: "human" } } };
    const legend = figureIdentityLegend("白栖雪近日可好", state);
    expect(legend).toContain("白栖雪（");
    expect(legend).toContain("按人物写");
  });
  it("未解锁（locked）不标人形——slots 初始就在但仍是兽", () => {
    const state = { varTree: { 世界: { 已认识人物: ["雪豹"] } }, companionState: { snowLeopard: { unlocked: false, active: false, data: null } } };
    const legend = figureIdentityLegend("白栖雪近日可好", state);
    expect(legend).not.toContain("按人物写");
  });
  it("物件名不蹭人名：七十味珍珠丸（图鉴在册）不提马珍珠", () => {
    const state = { varTree: { 世界: { 已认识人物: ["珍珠"] } }, companionState: {} };
    expect(figureIdentityLegend("随信附上一枚七十味珍珠丸", state)).toBe("");
    const real = figureIdentityLegend("珍珠在棚下嚼草料", state);
    expect(real === "" || real.includes("珍珠（兽类") || real.includes("珍珠（即")).toBe(true);
  });
  it("无具名人物或空文本零注入", () => {
    const state = { varTree: { 世界: { 已认识人物: ["鱼丽"] } } };
    expect(figureIdentityLegend("今日天气晴好", state)).toBe("");
    expect(figureIdentityLegend("", state)).toBe("");
    expect(figureIdentityLegend("鱼丽来了", { varTree: {} })).toBe("");
  });
});
