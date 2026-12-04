// v0.24.22 正统通用武学：十五门名目、品阶上限、特效键白名单、与武馆目录不撞 id。
import { describe, expect, it } from "vitest";
import { CLASSIC_STARTER_SKILLS, CLASSIC_SKILL_BY_ID, KUNGFU_CATEGORY } from "./classicKungfu.js";
import { SKILL_CATALOG } from "./qucuoKungfu.js";
import { STARTER_SKILLS } from "./starterKungfu.js";
import { SKILL_EFFECT_KEYS, deriveMoveFromSkill } from "../../rules/npc/npcSkillMoves.js";
import { explainMove, passiveBonusBrief } from "../../rules/economy/itemEffectText.js";

const EXPECTED = {
  剑法: ["青城剑法", "松风剑法", "两仪剑法"],
  刀法: ["四象刀法", "五虎断门刀", "狂风快刀"],
  拳掌: ["长拳十路", "八卦游身掌", "铁砂掌"],
  长兵重器: ["六合大枪", "玄铁开山戟"],
  暗器火器: ["漫天花雨"],
  奇门雅器: ["奇门八卦阵"],
  身法轻功: ["踏雪无痕"],
  基础内功: ["太极吐纳功"],
};
const SKILL_KEYS = new Set([
  "id", "name", "type", "quality", "price", "category", "fitWeapons", "moves", "moveType", "desc", "passiveBonus",
  ...SKILL_EFFECT_KEYS,
]);

describe("正统通用武学（v0.24.22）", () => {
  it("十五门按门类齐全，名字一字不差", () => {
    expect(CLASSIC_STARTER_SKILLS).toHaveLength(15);
    for (const [category, names] of Object.entries(EXPECTED)) {
      expect(CLASSIC_STARTER_SKILLS.filter((s) => s.category === category).map((s) => s.name)).toEqual(names);
    }
    expect(Object.values(KUNGFU_CATEGORY).sort()).toEqual(Object.keys(EXPECTED).sort());
  });

  it("品阶 ≤ 绿，开局所授不收钱", () => {
    for (const skill of CLASSIC_STARTER_SKILLS) {
      expect(["白", "绿"], skill.name).toContain(skill.quality);
      expect(skill.price).toBe(0);
      expect(skill.unlock).toBeUndefined();
    }
  });

  it("青城/松风复用武馆目录原条，其余 id 不与任何武学撞", () => {
    const catalogIds = new Set(Object.values(SKILL_CATALOG).flat().map((s) => s.id));
    const starterIds = new Set(STARTER_SKILLS.map((s) => s.id));
    expect(CLASSIC_SKILL_BY_ID.kf_qingchengjian.name).toBe("青城剑法");
    expect(CLASSIC_SKILL_BY_ID.kf_songfeng.name).toBe("松风剑法");
    for (const skill of CLASSIC_STARTER_SKILLS) {
      expect(starterIds.has(skill.id)).toBe(false);
      if (!["kf_qingchengjian", "kf_songfeng"].includes(skill.id)) expect(catalogIds.has(skill.id), skill.id).toBe(false);
    }
    expect(new Set(CLASSIC_STARTER_SKILLS.map((s) => s.id)).size).toBe(15);
  });

  it("只用战斗认得的特效键，每门都有招式名与说得出的效果", () => {
    for (const skill of CLASSIC_STARTER_SKILLS) {
      for (const key of Object.keys(skill)) expect(SKILL_KEYS.has(key), `${skill.name}.${key}`).toBe(true);
      expect(skill.moves.length, skill.name).toBeGreaterThanOrEqual(2);
      const text = skill.passiveBonus
        ? passiveBonusBrief(skill.passiveBonus)
        : explainMove(deriveMoveFromSkill({ ...skill, stage: "入门" })).map((l) => l.text).join("");
      expect(text, skill.name).toBeTruthy();
    }
  });
});
