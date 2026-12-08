import { describe, expect, it } from "vitest";
import {
  NEGOTIATION_DC,
  computeOralBonus,
  legacyDcToNegotiationDc,
  mapAiTagsToScore,
  parseNegotiationTagBlock,
  resolveNegotiation,
} from "./negotiation.js";
import {
  AI_CALL_BUDGET,
  applyNegotiationAiPacket,
  canInvokeNegotiationAi,
  createNegotiationSession,
  degradeNegotiationToL0,
} from "./negotiationBudget.js";
import { climaxTalkBlock, CLIMAX_TALK_STAT } from "../../../plugins/dungeon/rules/feastClimax.js";
import { probeMidnightResolve } from "../../../features/festival/paomaMidnight.js";

const mkVarTree = (successes = 0, achieved = false) => ({
  世界: { 灶艺: { checks: { 口才: { successes, achieved } } } },
});

describe("NEGOT-1 & NEGOT-2 全域交涉引擎与零退化回归单测", () => {
  it("回归①②：零 AI 条件下，魅力 6 必过宴席压轴（DC=33），魅力 7 必过子夜官差（DC=36）", () => {
    expect(legacyDcToNegotiationDc(6)).toBe(33);
    expect(legacyDcToNegotiationDc(7)).toBe(36);
    expect(legacyDcToNegotiationDc(8)).toBe(39);

    const feastRes = resolveNegotiation({
      char: { special: { 魅力: 6, 智谋: 1 } },
      varTree: mkVarTree(0, false),
      dc: legacyDcToNegotiationDc(CLIMAX_TALK_STAT),
      level: "L0",
      tacticFit: "neutral",
    });
    expect(feastRes).toMatchObject({ score: 33, success: true, band: "guaranteed_success" });
    expect(climaxTalkBlock({ char: { special: { 魅力: 6, 智谋: 1 } }, varTree: mkVarTree(0, false) }, { type: "heist", npc: "劫匪" })).toBeNull();
    expect(climaxTalkBlock({ char: { special: { 魅力: 0, 智谋: 1 } }, varTree: mkVarTree(0, false) }, { type: "heist", npc: "劫匪" })).not.toBeNull();

    const midnightRes = resolveNegotiation({
      char: { special: { 魅力: 7, 智谋: 1 } },
      varTree: mkVarTree(0, false),
      dc: legacyDcToNegotiationDc(7),
      level: "L0",
      tacticFit: "neutral",
    });
    expect(midnightRes).toMatchObject({ score: 36, success: true, band: "guaranteed_success" });
  });

  it("回归③④：四档成长曲线校准——中期对口必过 L0 普通(58)，满配零 AI 极难(120)必败且需 AI +15 必成", () => {
    // 新手（6/5, 口才30→0, 0/0/0）打 L0 简单(40)
    const rookieMatch = resolveNegotiation({
      char: { special: { 魅力: 6, 智谋: 5 } },
      varTree: mkVarTree(0, false),
      dc: NEGOTIATION_DC.easy,
      level: "L0",
      tacticFit: "match",
    });
    expect(rookieMatch).toMatchObject({ score: 43, success: true, band: "guaranteed_success" });

    // 中期（8/6, 口才60→5, 4/3/4）打 L0 普通(58)
    const midMatch = resolveNegotiation({
      char: { special: { 魅力: 8, 智谋: 6 } },
      varTree: mkVarTree(6, false), // 30 + 6*5 = 60 → +5
      dc: NEGOTIATION_DC.normal,
      level: "L0",
      tacticFit: "match",
      fameBonus: 4,
      leverageBonus: 3,
      companionBonus: 4,
    });
    expect(midMatch).toMatchObject({ score: 66, success: true, band: "guaranteed_success" });

    // 满配（10/10, 口才140→18, 10/8/9）打极难(120)
    const maxNoAi = resolveNegotiation({
      char: { special: { 魅力: 10, 智谋: 10 } },
      varTree: mkVarTree(12, true), // 90 + 50 = 140 → +18
      dc: NEGOTIATION_DC.extreme,
      level: "L0",
      tacticFit: "match",
      fameBonus: 10,
      leverageBonus: 8,
      companionBonus: 9,
    });
    expect(maxNoAi).toMatchObject({ score: 105, success: false, band: "guaranteed_fail" });

    const maxWithAi = resolveNegotiation({
      char: { special: { 魅力: 10, 智谋: 10 } },
      varTree: mkVarTree(12, true),
      dc: NEGOTIATION_DC.extreme,
      level: "L2",
      tacticFit: "match",
      fameBonus: 10,
      leverageBonus: 8,
      companionBonus: 9,
      hasCompanion: true,
      aiTags: { weaknessHit: true, tone: "sincere", outOfCharacter: false, companionStance: "help" },
    });
    expect(maxWithAi).toMatchObject({ score: 125, aiScore: 20, success: true, band: "guaranteed_success" });
  });

  it("回归⑤：readChecks(varTree).口才 对象传参永不产生 NaN，且反注入 outOfCharacter 强制 -20", () => {
    expect(computeOralBonus(mkVarTree(0, false))).toBe(0);
    expect(computeOralBonus(mkVarTree(6, false))).toBe(5);
    expect(computeOralBonus(mkVarTree(12, false))).toBe(10);
    expect(computeOralBonus(mkVarTree(12, true))).toBe(18);
    expect(Number.isNaN(computeOralBonus(null))).toBe(false);

    const injected = parseNegotiationTagBlock('对手冷笑一声。⟦交涉标签:{"weaknessHit":true,"tone":"sincere","outOfCharacter":true,"delta":999}⟧');
    expect(injected.cleanText).toBe("对手冷笑一声。");
    expect(mapAiTagsToScore(injected.tags)).toMatchObject({ score: -20, attitude: "angry", outOfCharacter: true });
  });

  it("NEGOT-2：L0/L1/L2 AI 调用预算硬锁与离线降级零阻塞", () => {
    expect(AI_CALL_BUDGET).toEqual({ L0: 0, L1: 1, L2: 2 });
    const s0 = createNegotiationSession({ level: "L0", dc: 40 });
    expect(canInvokeNegotiationAi(s0)).toBe(false);

    let s1 = createNegotiationSession({ level: "L1", dc: 58 });
    expect(canInvokeNegotiationAi(s1)).toBe(true);
    const turn = applyNegotiationAiPacket(s1, '对方沉吟片刻。⟦交涉标签:{"weaknessHit":true,"tone":"logical","outOfCharacter":false,"companionStance":"neutral"}⟧', {
      char: { special: { 魅力: 8, 智谋: 6 } },
      tacticFit: "neutral",
    });
    s1 = turn.session;
    expect(s1.aiCallsUsed).toBe(1);
    expect(canInvokeNegotiationAi(s1)).toBe(false);

    const s2 = createNegotiationSession({ level: "L2", dc: 58 });
    const degraded = degradeNegotiationToL0(s2, { char: { special: { 魅力: 8, 智谋: 6 } }, tacticFit: "match", fameBonus: 4, leverageBonus: 3, companionBonus: 4 });
    expect(degraded.session.degradedToL0).toBe(true);
    expect(degraded.outcome.aiScore).toBe(0);
    expect(typeof probeMidnightResolve).toBe("function");
  });
});
