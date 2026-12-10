import { describe, expect, it } from "vitest";
import {
  COOKOFF_CITY_FLAVOR,
  COOKOFF_STAGE_COPY,
  buildChefDuelChallengePrompt,
  buildChefDuelVerdictPrompt,
  buildCookoffNarrativePrompt,
  buildJudgeTastingPrompt,
  duelVerdictTagOf,
  formatChefDuelLog,
  formatCookoffLog,
  judgeCritiqueCueOf,
} from "./chefDuelCopy.js";

// 零年龄措辞守卫：文案与提示词中不得出现年龄词
const AGE_WORD_RE = /(?:\d+岁|[一二三四五六七八九十百]+岁|年方|花甲|古稀|半百|弱冠|豆蔻|老翁|老汉|少女|少年|年轻|年迈)/;

describe("chefDuelCopy 武侠江湖文案与叙事提示词", () => {
  it("三城风物与三赛段文案齐全、各有地域辨识度且零年龄词", () => {
    expect(Object.keys(COOKOFF_CITY_FLAVOR)).toEqual(["jinguan", "tiandu", "dajianlu"]);
    expect(Object.keys(COOKOFF_STAGE_COPY)).toEqual(["chu", "zheng", "jue"]);

    const banners = new Set();
    for (const c of Object.values(COOKOFF_CITY_FLAVOR)) {
      banners.add(c.banner);
      expect(c.venueCue.length).toBeGreaterThan(15);
      expect(c.judgingFocus.length).toBeGreaterThan(10);
      expect(AGE_WORD_RE.test(`${c.banner}${c.venueCue}${c.judgingFocus}`)).toBe(false);
    }
    expect(banners.size).toBe(3);

    for (const s of Object.values(COOKOFF_STAGE_COPY)) {
      expect(s.tag.length).toBeGreaterThanOrEqual(4);
      expect(AGE_WORD_RE.test(`${s.label}${s.tag}${s.tension}`)).toBe(false);
    }
  });

  it("duelVerdictTagOf 按净胜分准确区分四档江湖判签", () => {
    expect(duelVerdictTagOf(true, 18)).toBe("一勺破擂");
    expect(duelVerdictTagOf(true, 5)).toBe("半火压阵");
    expect(duelVerdictTagOf(false, -4)).toBe("差之毫厘");
    expect(duelVerdictTagOf(false, -20)).toBe("火候未足");
  });

  it("buildChefDuelChallengePrompt 生成带擂主路数与守擂线的叫阵提示词", () => {
    const bundle = buildChefDuelChallengePrompt({
      chef: {
        name: "巴特尔",
        epithet: "草甸炙王",
        cuisine: "康巴武盟",
        flavor: "糊辣",
        techniques: "烤串",
        cookware: "跑马会炭烤架",
        cap: 4,
        district: "大草甸",
        room: "断鞍古驿",
        hook: "斗厨台卫冕冠军，炭烤架常年不凉。",
      },
      minScore: 75,
      playerName: "阿青",
    });

    expect(bundle.kind).toBe("chefDuel.challenge");
    expect(bundle.title).toContain("巴特尔");
    expect(bundle.facts).toContain("75");
    expect(bundle.facts).toContain("跑马会炭烤架");
    expect(bundle.systemPrompt).toContain("不得提前写出胜负结果");
    expect(bundle.userPrompt).toContain("阿青");
    expect(AGE_WORD_RE.test(`${bundle.systemPrompt}\n${bundle.userPrompt}`)).toBe(false);
  });

  it("buildChefDuelVerdictPrompt 严格锚定实评分数、对味亮点与胜负归属", () => {
    const winBundle = buildChefDuelVerdictPrompt({
      chef: { name: "谢竹溪", epithet: "青竹蒸客" },
      dish: { name: "清蒸江团", materials: ["雅江江团", "嫩姜"], techniqueId: "蒸", flavorId: "xianxiang", base: 84 },
      score: 92,
      minScore: 75,
      won: true,
      margin: 17,
      hits: ["味型合口+5", "技法对路+3"],
      violations: [],
      renownGain: 40,
    });
    expect(winBundle.verdictTag).toBe("一勺破擂");
    expect(winBundle.facts).toContain("92 分");
    expect(winBundle.facts).toContain("味型合口+5");
    expect(winBundle.facts).toContain("厨名 +40");
    expect(AGE_WORD_RE.test(`${winBundle.systemPrompt}\n${winBundle.userPrompt}`)).toBe(false);

    const loseBundle = buildChefDuelVerdictPrompt({
      chef: { name: "谢竹溪", epithet: "青竹蒸客" },
      dish: { name: "糊锅杂烩", materials: ["辣椒"], techniqueId: "炒", flavorId: "mala", base: 52 },
      score: 52,
      minScore: 75,
      won: false,
      margin: -23,
      hits: [],
      violations: ["犯辣忌-15"],
    });
    expect(loseBundle.verdictTag).toBe("火候未足");
    expect(loseBundle.facts).toContain("犯辣忌-15");
    expect(loseBundle.facts).toContain("守擂成功");
  });

  it("judgeCritiqueCueOf 与 buildJudgeTastingPrompt 区分首席评委权重、偏重与口癖", () => {
    const cue = judgeCritiqueCueOf(
      {
        name: "余味",
        profile: { judgeWeight: 2.0, critiqueVoice: "鲜味要慢慢来", scoringBias: { ext: 2, creative: 1 } },
      },
      91,
      { hits: ["味型合口+5"], violations: [] },
    );
    expect(cue).toContain("首席评委");
    expect(cue).toContain("刀工火候");
    expect(cue).toContain("鲜味要慢慢来");
    expect(cue).toContain("91 分");

    const tasting = buildJudgeTastingPrompt({
      dish: { name: "玉笋酸辣鱼", base: 86, materials: ["雅江鱼", "春笋"] },
      judgeScores: [
        {
          judge: { name: "余味", profile: { judgeWeight: 2.0, critiqueVoice: "鲜味要慢慢来", scoringBias: { ext: 2 } } },
          score: 91,
          hits: ["味型合口+5"],
          violations: [],
        },
      ],
      final: true,
    });
    expect(tasting.facts).toContain("首席评委一锤压秤");
    expect(tasting.instruction).toContain("防千人一腔".slice(1));
  });

  it("buildCookoffNarrativePrompt 整合三城风物、赛段、评委品鉴与夺魁银簪事实", () => {
    const bundle = buildCookoffNarrativePrompt({
      cityKey: "dajianlu",
      stageId: "jue",
      dish: { name: "烈火酥油炙羊排", base: 90, materials: ["高原羊排", "酥油"] },
      score: 93,
      rank: 1,
      judgeScores: [
        {
          judge: { name: "余味", profile: { judgeWeight: 2.0, critiqueVoice: "鲜味要慢慢来", scoringBias: { pot: 2 } } },
          score: 94,
          hits: [],
          violations: [],
        },
        {
          judge: { name: "格桑旺姆", profile: { judgeWeight: 1.5, critiqueVoice: "火候差一息也不行", scoringBias: { pot: 2, diff: 1 } } },
          score: 92,
          hits: ["味型合口+5"],
          violations: [],
        },
      ],
      opponents: [{ name: "扎西铁肩", score: 78 }, { name: "巴特尔", score: 82 }],
      prize: { silver: 500, renown: 100, star: true },
      starAwarded: true,
    });

    expect(bundle.cityAtmosphere).toContain("打箭炉".slice(0, 0) || "茶马");
    expect(bundle.stageTag).toBe("决赛定鼎");
    expect(bundle.facts).toContain("康巴烈火茶马宴");
    expect(bundle.facts).toContain("鱼尾银簪");
    expect(bundle.facts).toContain("扎西铁肩 78 分");
    expect(AGE_WORD_RE.test(`${bundle.systemPrompt}\n${bundle.userPrompt}`)).toBe(false);
  });

  it("formatChefDuelLog 与 formatCookoffLog 输出精炼江湖事实播报行", () => {
    const duelLine = formatChefDuelLog({
      chef: { name: "老孙" },
      dish: { name: "老汤炖笋" },
      score: 68,
      minScore: 45,
      won: true,
      margin: 23,
      renownGain: 10,
    });
    expect(duelLine).toContain("斗厨亮灶");
    expect(duelLine).toContain("老汤炖笋");
    expect(duelLine).toContain("一勺破擂");

    const cookoffLine = formatCookoffLog({
      cityKey: "jinguan",
      stageId: "chu",
      dish: { name: "芙蓉鸡片" },
      score: 88,
      rank: 1,
      prize: { silver: 50, renown: 30 },
      starAwarded: false,
    });
    expect(cookoffLine).toContain("锦官城·天府百味大比");
    expect(cookoffLine).toContain("初赛");
    expect(cookoffLine).toContain("50 两");
  });
});
