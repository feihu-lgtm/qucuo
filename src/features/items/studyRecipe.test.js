// PR-4 背包「使用」配方物品真解锁：研读学会（配方出包、耗一个时辰、江湖提示）、重复研读不耗；
// 学会后灶台按真实用料 × 技法做出这道菜，没学会做不出（落到妙手偶得）。
import { describe, expect, it } from "vitest";
import { consumeItem, studyRecipeScroll } from "./logic.js";
import { cookMeal } from "../buildings/venue.js";

const apply = (state, result) => {
  const next = { ...state };
  for (const [k, v] of Object.entries(result.changes || {})) {
    next[k] = typeof v === "function" ? v(state[k]) : (v && typeof v === "object" && v.apply ? v.apply(state) : v);
  }
  return next;
};
const base = (inv) => ({ time: 100, char: { hp: [60, 100], money: 10, special: {} }, inv, varTree: {}, skills: [], flags: [] });

describe("研读配方", () => {
  it("「使用」狗不理包子配方：学会、配方出包、耗一个时辰、给出提示", () => {
    const s = base([{ name: "狗不理包子配方", category: "misc", quality: "绿", tags: ["食谱"] }, { name: "熊猫笋" }]);
    const out = consumeItem(s, s.inv[0]);
    expect(out.logs.map((l) => l.text).join("")).toContain("学会菜谱「狗不理包子」");
    const varTree = out.changes.varTree(s.varTree);
    expect(varTree.世界.菜谱.learned).toEqual(["狗不理包子"]);
    expect(out.changes.inv).toBeTruthy();
    expect(out.changes.time).toBeTruthy();
  });
  it("已学会再研读：不耗东西不耗时，只提示", () => {
    const s = { ...base([{ name: "狗不理包子配方" }]), varTree: { 世界: { 菜谱: { learned: ["狗不理包子"] } } } };
    const out = studyRecipeScroll(s, s.inv[0]);
    expect(out.changes).toBeUndefined();
    expect(out.logs[0].text).toContain("早已烂熟于心");
  });
  it("不是配方的东西照旧走服用通道", () => {
    expect(studyRecipeScroll(base([]), { name: "熊猫笋" })).toBeNull();
  });
});

describe("学会后灶台做得出这道菜", () => {
  const mats = ["鱼定村醪糟", "内江红糖", "鸡蛋"];
  const inv = mats.map((name) => ({ name, tags: ["食材"] }));
  it("没学会：同样用料与技法做不出「醪糟红糖羹」", () => {
    const out = cookMeal(base(inv), { materials: mats, techniqueId: "炖", freestyle: true, dish: { name: "无名小菜" } });
    const text = out.logs.map((l) => l.text).join("");
    expect(text).not.toContain("醪糟红糖羹");
    expect(text).not.toContain("悟性+1");
  });
  it("学会后：按菜谱成菜——名字是「醪糟红糖羹」、吃到菜谱的回血与悟性增益", () => {
    const s = { ...base(inv), varTree: { 世界: { 菜谱: { learned: ["醪糟红糖羹"] } } } };
    const out = cookMeal(s, { materials: mats, techniqueId: "炖", dish: { name: "醪糟红糖羹" } });
    const text = out.logs.map((l) => l.text).join("");
    expect(text).toContain("「醪糟红糖羹」出锅");
    expect(text).toContain("悟性+1");
    expect(out.changes.char).toBeTruthy();
  });
});
