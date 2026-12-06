import { describe, expect, it } from "vitest";
import { fallenTag, hasHpNumber, healTier, severityTier, vitalityTier } from "./vitalityScale.js";

describe("打击力度档位", () => {
  it("边界值落档", () => {
    expect(severityTier(0, 100)).toBeNull();
    expect(severityTier(4, 100).tag).toBe("擦皮轻伤");
    expect(severityTier(5, 100).tag).toBe("轻创");
    expect(severityTier(14, 100).tag).toBe("轻创");
    expect(severityTier(15, 100).tag).toBe("实打实受创");
    expect(severityTier(29, 100).tag).toBe("实打实受创");
    expect(severityTier(30, 100).tag).toBe("沉重一击");
    expect(severityTier(49, 100).tag).toBe("沉重一击");
    expect(severityTier(50, 100).tag).toBe("骇人重创");
    expect(severityTier(79, 100).tag).toBe("骇人重创");
    expect(severityTier(80, 100).tag).toBe("致命绝杀");
  });
  it("68/1245 是擦皮，365/305 是绝杀；打到归零也算绝杀", () => {
    expect(severityTier(68, 1245).tag).toBe("轻创");
    expect(severityTier(40, 1245).tag).toBe("擦皮轻伤");
    expect(severityTier(365, 305).tag).toBe("致命绝杀");
    expect(severityTier(10, 100, { hpAfter: 0 }).tag).toBe("致命绝杀");
  });
});

describe("剩余体态档位", () => {
  it("边界值落档", () => {
    expect(vitalityTier(85, 100).tag).toBe("游刃有余");
    expect(vitalityTier(84, 100).tag).toBe("气血微乱");
    expect(vitalityTier(60, 100).tag).toBe("气血微乱");
    expect(vitalityTier(59, 100).tag).toBe("伤势渐显");
    expect(vitalityTier(35, 100).tag).toBe("伤势渐显");
    expect(vitalityTier(34, 100).tag).toBe("摇摇欲坠");
    expect(vitalityTier(15, 100).tag).toBe("摇摇欲坠");
    expect(vitalityTier(14, 100).tag).toBe("强弩之末");
    expect(vitalityTier(1, 1000).tag).toBe("强弩之末");
  });
  it("归零按战斗性质写；玩家恒重伤倒地", () => {
    expect(vitalityTier(0, 100, { fightKind: "spar" }).tag).toBe("力竭认输");
    expect(vitalityTier(0, 100, { fightKind: "hostile" }).tag).toBe("重伤倒地");
    expect(vitalityTier(0, 100, { fightKind: "lethal" }).tag).toBe("气绝身亡");
    for (const fightKind of ["spar", "hostile", "lethal", undefined]) {
      expect(vitalityTier(0, 100, { isPlayer: true, fightKind }).tag).toBe("重伤倒地");
      expect(fallenTag({ isPlayer: true, fightKind })).toBe("重伤倒地");
    }
  });
});

describe("回气档位与去数字检查", () => {
  it("回气三档", () => {
    expect(healTier(0, 100)).toBeNull();
    expect(healTier(9, 100).tag).toBe("略微顺气");
    expect(healTier(10, 100).tag).toBe("气血回转");
    expect(healTier(25, 100).tag).toBe("精气复振");
  });
  it("识别报数出戏", () => {
    expect(hasHpNumber("打掉六十八点")).toBe(true);
    expect(hasHpNumber("余二百一十八")).toBe(true);
    expect(hasHpNumber("打中珍珠730点")).toBe(true);
    expect(hasHpNumber("一招「三叠浪」震得她气血翻涌")).toBe(false);
  });
});
