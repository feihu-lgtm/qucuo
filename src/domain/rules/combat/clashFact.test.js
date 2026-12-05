// BATTLE-2 气血占比换算与交叉动作矩阵
import { describe, expect, it } from "vitest";
import { damageSeverity, healMagnitude, vitalityState } from "./vitalityScale.js";
import { formatClashFact, moveKind, teamEventToClash } from "./clashFact.js";

describe("气血占比换算三张表", () => {
  it("打击力度边界：5/15/30/50/80%", () => {
    expect([0.04, 0.05, 0.15, 0.3, 0.5, 0.8].map((r) => damageSeverity(r * 1000, 1000)))
      .toEqual(["擦皮轻伤", "轻创", "实打实受创", "沉重一击", "骇人重创", "致命绝杀"]);
    expect(damageSeverity(10, 1000, { killed: true })).toBe("致命绝杀");
  });

  it("剩余体态边界：85/60/35/15/1%，归零按身份与性质写", () => {
    expect([0.85, 0.6, 0.35, 0.15, 0.01].map((r) => vitalityState(r * 1000, 1000))).toEqual(["游刃有余", "气血微乱", "伤势渐显", "摇摇欲坠", "强弩之末"]);
    expect(vitalityState(0, 305, { isPlayer: true, fightKind: "lethal" })).toBe("重伤倒地");
    expect(vitalityState(0, 600, { fightKind: "lethal" })).toBe("气绝身亡");
    expect(vitalityState(0, 600, { fightKind: "spar" })).toBe("力竭认输");
    expect(vitalityState(0, 600, { fightKind: "hostile" })).toBe("倒地不起");
  });

  it("回气档位", () => {
    expect([0.05, 0.1, 0.25].map((r) => healMagnitude(r * 100, 100))).toEqual(["略微顺气", "气血回转", "精气复振"]);
  });
});

const you = (move, hp = [305, 305]) => ({ name: "你", isPlayer: true, move, hp });
const yun = (move, hp = [1177, 1245]) => ({ name: "云无月", move, hp });
const ATK = (name) => ({ name, type: "攻击" });
const HEAL = { name: "回气", type: "状态", slot: "回气" };
const DEF = { name: "铁布衫", type: "防御" };
const STA = { name: "点穴手", type: "状态" };

describe("交叉动作矩阵", () => {
  it("五类归类", () => {
    expect([ATK("拳"), DEF, HEAL, STA, null].map(moveKind)).toEqual(["ATK", "DEF", "HEAL", "STA", "IDLE"]);
  });

  it("出手方在调息、对面动手：换成对面当攻方写，主语与招式都在（不再出「被趁隙打了」）", () => {
    const f = formatClashFact({ a: yun(HEAL), b: you(ATK("漫天花雨")), dmgToA: 68, dmgToB: 0 }, { fightKind: "lethal" });
    expect(f.placeholder).toBe("云无月正运起「回气」调息，你趁隙以「漫天花雨」突袭云无月，云无月受创68点（余1177/1245）。");
    expect(f.promptFact).toBe("云无月正运起「回气」调息，你趁隙以「漫天花雨」突袭云无月，云无月吃了这一记，属「轻创」，此刻游刃有余。");
  });

  it("攻对攻：压过、反压、互伤、相抵四种都写清谁伤了谁", () => {
    const base = { a: yun(ATK("拼力一击")), b: you(ATK("漫天花雨")) };
    expect(formatClashFact({ ...base, dmgToB: 40 }).placeholder).toContain("云无月压过你，你受创40点");
    expect(formatClashFact({ ...base, dmgToA: 40 }).placeholder).toContain("你反压云无月，云无月受创40点");
    expect(formatClashFact({ ...base, dmgToA: 10, dmgToB: 20 }).placeholder).toContain("两人互有损伤");
    expect(formatClashFact(base).placeholder).toContain("劲力相抵，谁也没伤着谁");
  });

  it("攻对守：破防或架住，反震另起", () => {
    expect(formatClashFact({ a: you(ATK("拳")), b: yun(DEF), dmgToB: 30 }).placeholder).toContain("云无月运起「铁布衫」护身招架，仍被破防，云无月受创30点");
    expect(formatClashFact({ a: you(ATK("拳")), b: yun(DEF), dmgToA: 5 }).placeholder).toContain("稳稳架住了这一击，反震之下你受创5点");
  });

  it("攻对无暇招架、状态手段、转火", () => {
    expect(formatClashFact({ a: you(ATK("拳")), b: yun(null), dmgToB: 30 }).placeholder).toContain("云无月无暇招架，云无月受创30点");
    expect(formatClashFact({ a: you(STA), b: yun(null), statusToB: "麻穴" }).placeholder).toContain("云无月中了「麻穴」");
    expect(formatClashFact({ a: you(STA), b: yun(null) }).placeholder).toContain("你的手段落了空");
    expect(formatClashFact({ a: you(ATK("拳")), b: yun(null), dmgToB: 1, redirected: true }).placeholder).toMatch(/^原定目标已倒，你顺势转攻云无月，/);
  });

  it("致命一击：倒下紧跟其后；你和同伴倒下写重伤倒地，敌人按性质写", () => {
    const f = formatClashFact({ a: yun(ATK("拼力一击")), b: you(ATK("漫天花雨"), [0, 305]), dmgToB: 365 }, { fightKind: "lethal" });
    expect(f.placeholder).toBe("云无月以「拼力一击」攻向你，你以「漫天花雨」迎击，云无月压过你，你受创365点（余0/305）。你重伤倒地。");
    expect(f.promptFact).toContain("你吃了这一记，属「致命绝杀」。你重伤倒地。");
    expect(f.fallen).toEqual(["你"]);
    const ally = formatClashFact({ a: yun(ATK("拼力一击")), b: { name: "珍珠", isAlly: true, move: ATK("踏雪疾驰"), hp: [0, 730] }, dmgToB: 730 }, { fightKind: "lethal" });
    expect(ally.placeholder).toContain("珍珠重伤倒地。");
    const foe = formatClashFact({ a: you(ATK("拳")), b: yun(null, [0, 1245]), dmgToB: 99 }, { fightKind: "lethal" });
    expect(foe.placeholder).toContain("云无月气绝身亡。");
  });

  it("双方都不动手：各写各的起守、调息", () => {
    const f = formatClashFact({ a: { name: "魇兽幼体", move: DEF, hp: [500, 500] }, b: null });
    expect(f.placeholder).toBe("魇兽幼体运起「铁布衫」摆出守势。");
    expect(f.promptFact).toBe("魇兽幼体运起「铁布衫」摆出守势（魇兽幼体此刻游刃有余）。");
  });

  it("团战条目转换：玩家恒称「你」，同伴标记为己方", () => {
    const e = { actor: { id: "p", name: "123", move: ATK("漫天花雨") }, target: { id: "y", name: "云无月", move: null }, result: { damageToB: 68, hpAfterA: [305, 305], hpAfterB: [1177, 1245] } };
    const ev = teamEventToClash(e, (u) => u.id === "p", (u) => u.id === "p");
    expect(ev.a).toMatchObject({ name: "你", isPlayer: true, isAlly: true });
    expect(formatClashFact(ev).placeholder).toContain("你以「漫天花雨」攻向云无月，云无月无暇招架");
  });
});
