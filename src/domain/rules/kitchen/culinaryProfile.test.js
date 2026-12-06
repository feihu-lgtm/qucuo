// FEAST-6 PR-A：评委/选手/东家档案推导行为回归（设计稿 §8）。
import { describe, it, expect } from "vitest";
import {
  deriveEventRole, deriveJudgeWeight, deriveScoringBias, derivePoisonCheck,
  deriveChefTier, deriveCritiqueVoice, deriveFeastProfile,
} from "./culinaryProfile.js";

describe("culinaryProfile FEAST-6 评委/选手推导", () => {
  it("角色推断：评委/选手/东家/食客四档，缺省 diner", () => {
    expect(deriveEventRole({ brief: "茶马宴大评委" })).toBe("judge");
    expect(deriveEventRole({ lifeHistory: "百味大比常胜亚军" })).toBe("contestant");
    expect(deriveEventRole({ brief: "茶马行馆女东家" })).toBe("host");
    expect(deriveEventRole({ brief: "寻常食客" })).toBe("diner");
    expect(deriveEventRole({})).toBe("diner");
  });
  it("打分权重：首席 2.0、评委 1.5、常人 1.0", () => {
    expect(deriveJudgeWeight({ brief: "三城大赛首席评委" })).toBe(2.0);
    expect(deriveJudgeWeight({ brief: "茶马宴大评委" })).toBe(2.0);
    expect(deriveJudgeWeight({ lifeHistory: "她坐评委席" })).toBe(1.5);
    expect(deriveJudgeWeight({})).toBe(1.0);
  });
  it("偏重维度按据点：锦官味型刀工/天都药膳/打箭炉硬菜", () => {
    expect(deriveScoringBias({ homeDistrict: "锦官城" })).toEqual({ ext: 2, creative: 1 });
    expect(deriveScoringBias({ homeDistrict: "天都镇" })).toEqual({ syn: 2, int: 1 });
    expect(deriveScoringBias({ homeDistrict: "打箭炉" })).toEqual({ pot: 2, diff: 1 });
    expect(deriveScoringBias({ homeDistrict: "鱼定村" })).toEqual({});
  });
  it("毒检阈值：眼功/毒术/评委加成且确定性", () => {
    const sharp = derivePoisonCheck({ kungfu: { basic: "眼功" }, brief: "评委" });
    const plain = derivePoisonCheck({});
    expect(sharp).toBeGreaterThan(plain);
    expect(sharp).toBeLessThanOrEqual(100);
    expect(derivePoisonCheck({ kungfu: { basic: "眼功" }, brief: "评委" })).toBe(sharp); // 确定性
  });
  it("厨阶推导：宗师 5、守擂 4、掌勺 3、缺省 2", () => {
    expect(deriveChefTier({ brief: "一方灶王" })).toBe(5);
    expect(deriveChefTier({ lifeHistory: "斗厨台卫冕冠军" })).toBe(4);
    expect(deriveChefTier({ brief: "醉仙楼总掌勺" })).toBe(4);
    expect(deriveChefTier({ brief: "马帮锅头" })).toBe(3);
    expect(deriveChefTier({})).toBe(2);
  });
  it("口癖种子确定性且非空；全量档案合并键齐", () => {
    expect(deriveCritiqueVoice({ archetype: "fierce" })).toBeTruthy();
    const p = deriveFeastProfile({ brief: "茶马宴大评委", homeDistrict: "打箭炉", likes: "爱麻辣" });
    expect(p.role).toBe("judge");
    expect(p.judgeWeight).toBe(2.0);
    expect(p.scoringBias).toEqual({ pot: 2, diff: 1 });
    expect(Array.isArray(p.flavors)).toBe(true);
    expect(Array.isArray(p.taboos)).toBe(true);
    expect(typeof p.critiqueVoice).toBe("string");
  });
});
