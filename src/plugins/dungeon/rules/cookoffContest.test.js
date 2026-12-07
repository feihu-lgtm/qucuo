// FEAST-6 PR-C cookoffContest 行为级回归：评委/对手真实溯源、对手分种子可复现、
// 评委权重决赛生效、晋级闸边界、每菜只计一次、旧档无 parts 不炸。
import { describe, expect, it } from "vitest";
import {
  buildCookoffConfig, contestJudges, contestOpponents, opponentScore, judgeDishScore, panelScore,
  playerRank, pickEntryDish, contestAdvanceBlock, prizeFor, isCookoffDay, cookoffIdOf,
  COOKOFF_PRIZE_SILVER, COOKOFF_RENOWN,
} from "./cookoffContest.js";
import { validateCeremonyConfig } from "../data/universalSchema.js";
import { getResidentNpcs } from "../../../domain/data/npc/residentNpcs.js";
import { CHEF_ROSTER } from "../../../domain/rules/kitchen/chefRoster.js";

const residentsOf = (d) => getResidentNpcs(d) || [];

describe("FEAST-6 PR-C 大赛配置与赛历", () => {
  it("三城配置全过 validateCeremonyConfig 同一把校验", () => {
    for (const key of ["jinguan", "tiandu", "dajianlu"]) {
      const cfg = buildCookoffConfig(key, { id: `cookoff_${key}_30` });
      expect(validateCeremonyConfig(cfg), key).toEqual([]);
      expect(cfg.meters.map((m) => m.key)).toEqual(["礼数", "水准"]);
      expect(cfg.floors.map((f) => f.id)).toEqual(["chu", "zheng", "jue"]);
    }
  });

  it("赛历错峰固定可复现，同届 id 幂等", () => {
    expect(isCookoffDay("jinguan", 30)).toBe(true);
    expect(isCookoffDay("jinguan", 31)).toBe(false);
    expect(isCookoffDay("tiandu", 40)).toBe(true);
    expect(isCookoffDay("dajianlu", 50)).toBe(true);
    // 同一城 30 日内只开一次
    const days = Array.from({ length: 30 }, (_, i) => i + 30).filter((d) => isCookoffDay("jinguan", d));
    expect(days.length).toBe(1);
    expect(cookoffIdOf("jinguan", 30)).toBe(cookoffIdOf("jinguan", 30));
  });
});

describe("FEAST-6 PR-C 评委与对手真实溯源", () => {
  it("三城评委席非空且含余味（首席评委 weight 2.0），全部真实在册 NPC", () => {
    for (const key of ["jinguan", "tiandu", "dajianlu"]) {
      const district = { jinguan: "锦官城", tiandu: "天都镇", dajianlu: "打箭炉" }[key];
      const judges = contestJudges(key, { residents: residentsOf(district) });
      expect(judges.length, key).toBeGreaterThanOrEqual(1);
      const rosterNames = new Set(CHEF_ROSTER.map((c) => c.name));
      const residentNames = new Set(residentsOf(district).map((n) => n.name));
      for (const j of judges) {
        expect(rosterNames.has(j.name) || residentNames.has(j.name), `${key}:${j.name}`).toBe(true);
      }
      // 余味是三城大赛首席评委——在世即在席
      expect(judges[0].name).toBe("余味");
      expect(judges[0].profile.judgeWeight).toBe(2.0);
    }
  });

  it("对手池非空、评委不进对手席、至多 4 名", () => {
    for (const key of ["jinguan", "tiandu", "dajianlu"]) {
      const district = { jinguan: "锦官城", tiandu: "天都镇", dajianlu: "打箭炉" }[key];
      const judges = contestJudges(key, { residents: residentsOf(district) });
      const opps = contestOpponents(key, { residents: residentsOf(district), judgeNames: judges.map((j) => j.name) });
      expect(opps.length, key).toBeGreaterThanOrEqual(2);
      expect(opps.length).toBeLessThanOrEqual(4);
      for (const o of opps) expect(judges.map((j) => j.name)).not.toContain(o.name);
    }
  });

  it("对手分 chefTier 基准+种子波动：同参同果可复现，宗师高于学徒档", () => {
    const a = opponentScore("cookoff_jinguan_30", "chu", { name: "柳含烟", profile: { chefTier: 4 } });
    const b = opponentScore("cookoff_jinguan_30", "chu", { name: "柳含烟", profile: { chefTier: 4 } });
    expect(a).toBe(b);
    const t5 = opponentScore("x", "chu", { name: "某宗师", profile: { chefTier: 5 } });
    const t1 = opponentScore("x", "chu", { name: "某宗师", profile: { chefTier: 1 } });
    expect(t5).toBeGreaterThan(t1); // 同种子波动下基准差 40 必然拉开
  });
});

describe("FEAST-6 PR-C 评委打分", () => {
  const dish = {
    score: 70, techniqueId: "chao", flavorId: "mala", materials: ["辣椒"],
    parts: { external: 80, internal: 60, difficulty: 70, synergy: 60, pot: 50 },
    tasteFacts: { meat: false, spicy: true, alcohol: false },
  };

  it("偏重维度加权：bias 命中维拉分，无 bias 均衡", () => {
    const extJudge = { scoringBias: { ext: 2 }, flavors: [], techs: [], cravings: [], taboos: [] };
    const potJudge = { scoringBias: { pot: 2 }, flavors: [], techs: [], cravings: [], taboos: [] };
    const plain = { scoringBias: {}, flavors: [], techs: [], cravings: [], taboos: [] };
    const sExt = judgeDishScore(dish, extJudge);
    const sPot = judgeDishScore(dish, potJudge);
    const sPlain = judgeDishScore(dish, plain);
    expect(sExt).toBeGreaterThan(sPlain); // external 80 最高，ext 偏重拉高
    expect(sPot).toBeLessThan(sPlain);    // pot 50 最低，pot 偏重拉低
  });

  it("口味命中加分、犯忌扣分、旧流水无 parts 只吃 total 不炸", () => {
    const lover = { scoringBias: {}, flavors: ["mala"], techs: ["chao"], cravings: [], taboos: [] };
    const hater = { scoringBias: {}, flavors: [], techs: [], cravings: [], taboos: ["辣"] };
    expect(judgeDishScore(dish, lover)).toBeGreaterThan(judgeDishScore(dish, { scoringBias: {}, flavors: [], techs: [], cravings: [], taboos: [] }));
    expect(judgeDishScore(dish, hater)).toBeLessThan(judgeDishScore(dish, { scoringBias: {}, flavors: [], techs: [], cravings: [], taboos: [] }));
    const legacy = { score: 66, techniqueId: "chao" }; // 无 parts 无 tasteFacts
    expect(() => judgeDishScore(legacy, lover)).not.toThrow();
    expect(judgeDishScore(legacy, { scoringBias: {}, flavors: [], techs: [], cravings: [], taboos: [] })).toBe(66);
  });

  it("决赛按 judgeWeight 加权：首席评委权重生效", () => {
    const judges = [
      { name: "余味", profile: { judgeWeight: 2.0, scoringBias: { ext: 2 }, flavors: [], techs: [], cravings: [], taboos: [] } },
      { name: "陪评", profile: { judgeWeight: 1.0, scoringBias: { pot: 2 }, flavors: [], techs: [], cravings: [], taboos: [] } },
    ];
    const weighted = panelScore(dish, judges, { final: true });
    const plain = panelScore(dish, judges, { final: false });
    const sHigh = judgeDishScore(dish, judges[0].profile);
    const sLow = judgeDishScore(dish, judges[1].profile);
    expect(weighted).toBeGreaterThan(plain); // 高分评委权重 2.0 拉高
    expect(weighted).toBeCloseTo(Math.round((sHigh * 2 + sLow) / 3), 0);
    expect(plain).toBeCloseTo(Math.round((sHigh + sLow) / 2), 0);
  });
});

describe("FEAST-6 PR-C 名次/选菜/晋级/彩头", () => {
  it("名次=1+严格高于玩家的对手数", () => {
    const opps = [
      { name: "a", profile: { chefTier: 5 } },
      { name: "b", profile: { chefTier: 1 } },
    ];
    const hi = opponentScore("cid", "chu", opps[0]);
    expect(playerRank(hi, "cid", "chu", opps)).toBe(1); // 平最高分不落后（严格高于才算）
    expect(playerRank(0, "cid", "chu", opps)).toBe(3);
  });

  it("呈菜只认开赛后本据点新菜，每菜只计一次", () => {
    const dishes = [
      { seq: 1, district: "锦官城", score: 90, name: "赛前菜" },   // 开赛前
      { seq: 5, district: "锦官城", score: 80, name: "合格菜" },
      { seq: 6, district: "天都镇", score: 99, name: "他处菜" },   // 不是本据点
      { seq: 7, district: "锦官城", score: 85, name: "用过菜" },
    ];
    const pick = pickEntryDish(dishes, { district: "锦官城", seqFloor: 2, usedSeqs: [7] });
    expect(pick?.name).toBe("合格菜"); // 99 他处不算、85 用过不算、90 赛前不算
    expect(pickEntryDish(dishes, { district: "锦官城", seqFloor: 2, usedSeqs: [5, 7] })).toBeNull();
  });

  it("晋级闸：正赛须初赛前3+主厨阶或名动川西；决赛须正赛前2", () => {
    const vt = { 世界: { 人生: { 营生: { stage: "学徒" }, 名号: { 厨名: 0 } } } };
    // 初赛随便进
    expect(contestAdvanceBlock(vt, 0, [])).toBeNull();
    // 未上榜/名次不够
    expect(contestAdvanceBlock(vt, 1, [])).toContain("初赛未上榜");
    expect(contestAdvanceBlock(vt, 1, [{ stage: "chu", rank: 4 }])).toContain("前3名");
    // 名次够但营生厨名双不够
    expect(contestAdvanceBlock(vt, 1, [{ stage: "chu", rank: 1 }])).toContain("主厨");
    // 主厨阶放行
    const vtChef = { 世界: { 人生: { 营生: { stage: "主厨" }, 名号: { 厨名: 0 } } } };
    expect(contestAdvanceBlock(vtChef, 1, [{ stage: "chu", rank: 3 }])).toBeNull();
    // 名动川西放行（厨名 650）
    const vtRenown = { 世界: { 人生: { 营生: { stage: "帮厨" }, 名号: { 厨名: 650 } } } };
    expect(contestAdvanceBlock(vtRenown, 1, [{ stage: "chu", rank: 2 }])).toBeNull();
    // 决赛闸
    expect(contestAdvanceBlock(vtChef, 2, [{ stage: "chu", rank: 1 }, { stage: "zheng", rank: 3 }])).toContain("前2名");
    expect(contestAdvanceBlock(vtChef, 2, [{ stage: "chu", rank: 1 }, { stage: "zheng", rank: 2 }])).toBeNull();
    // 旧档无人生字段不炸
    expect(() => contestAdvanceBlock({}, 1, [{ stage: "chu", rank: 1 }])).not.toThrow();
  });

  it("彩头只发夺冠，定额常量与档位一致", () => {
    expect(prizeFor("chu", 1)).toMatchObject({ silver: COOKOFF_PRIZE_SILVER.chu, renown: COOKOFF_RENOWN.chu, star: false });
    expect(prizeFor("jue", 1)?.star).toBe(true);
    expect(prizeFor("chu", 2)).toBeNull();
    expect(prizeFor("zheng", 3)).toBeNull();
  });
});
