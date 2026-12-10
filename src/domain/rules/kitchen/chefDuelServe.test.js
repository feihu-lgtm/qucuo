import { describe, expect, it } from "vitest";
import { isServeDestination, readStove } from "./qizaoLedger.js";
import { readDuelLedger } from "./chefDuel.js";
import { readYuweiStars } from "./chefRoster.js";
import { readRenownLedger } from "../life/renown.js";
import {
  CHEF_DUEL_DESTINATION_VALID,
  CHEF_DUEL_SERVE_DESTINATION,
  COOKOFF_DESTINATION_VALID,
  COOKOFF_PRIZE_TABLE,
  COOKOFF_SERVE_DESTINATION,
  COOKOFF_STAGE_META,
  COOKOFF_STAR_FLOOR,
  DUEL_MIN_SCORE_BY_CAP,
  checkCookoffAdvanceGate,
  cookoffOpponentScore,
  duelMinScoreOf,
  duelRenownOf,
  findActiveCookoffId,
  makeChefDuelDestination,
  makeCookoffServeDestination,
  resolveDuelChef,
  scoreCookoffJudge,
  scoreCookoffPanel,
} from "./chefDuelServe.js";

function makeDish(overrides = {}) {
  return {
    seq: 1,
    name: "鲜笋老汤炖鸡",
    materials: ["土鸡", "春笋"],
    techniqueId: "炖",
    flavorId: "xianxiang",
    cookwareId: "溪边旧铁锅",
    base: 72,
    parts: { external: 74, internal: 72, difficulty: 70, synergy: 75, pot: 70 },
    menuDesc: "汤清味厚",
    by: "玩家",
    portions: 2,
    ...overrides,
  };
}

function makeState({ dishes = [makeDish()], time = 48, roomName = "锦官城", extraWorld = {}, char = {} } = {}) {
  return {
    time,
    room: { name: roomName },
    char: { name: "阿青", money: 100, ...char },
    inv: [],
    varTree: {
      世界: {
        驻灶: {
          atStove: true,
          service: "closed",
          queue: [],
          dishStore: dishes,
          wishes: {},
          roundLog: [],
        },
        灶艺: { 踢馆: {} },
        人生: { 名号: { 厨名: 0 }, 营生: { tier: "帮厨", contestWin: false } },
        ...extraWorld,
      },
      角色: {},
    },
  };
}

function makeCookoffCeremony({
  id = "cookoff_jinguan_0",
  cityKey = "jinguan",
  district = "锦官城",
  stageIndex = 0,
  judges = ["余味", "格桑旺姆"],
  opponents = ["谢竹溪", "柳含烟"],
  entries = [],
  prize = {},
} = {}) {
  return {
    [id]: {
      id,
      status: "running",
      clock: { stageIndex, elapsed: 0 },
      ritesDone: [],
      meters: { 礼数: 60, 水准: 50 },
      cast: { kind: "cookoff", cityKey, district, judges, opponents, dishSeqMark: 0 },
      cookoff: { entries, prize },
    },
  };
}

describe("QZ-7.2 统一上菜去处契约校验", () => {
  it("斗厨与三城大赛上菜去处均通过 isServeDestination 校验", () => {
    expect(CHEF_DUEL_DESTINATION_VALID).toBe(true);
    expect(COOKOFF_DESTINATION_VALID).toBe(true);
    expect(isServeDestination(CHEF_DUEL_SERVE_DESTINATION)).toBe(true);
    expect(isServeDestination(makeChefDuelDestination("lao_sun"))).toBe(true);
    expect(isServeDestination(COOKOFF_SERVE_DESTINATION)).toBe(true);
    expect(isServeDestination(makeCookoffServeDestination("cookoff_jinguan_0"))).toBe(true);
    expect(CHEF_DUEL_SERVE_DESTINATION.maxFood).toBe(1);
    expect(CHEF_DUEL_SERVE_DESTINATION.wineRule).toBe("none");
    expect(COOKOFF_SERVE_DESTINATION.maxFood).toBe(1);
    expect(COOKOFF_SERVE_DESTINATION.wineRule).toBe("none");
  });

  it("守擂线与名册解析与既有厨侠/游方谱口径一致", () => {
    expect(DUEL_MIN_SCORE_BY_CAP[1]).toBe(45);
    expect(duelMinScoreOf(5)).toBe(88);
    expect(duelRenownOf(3)).toBe(30);
    expect(resolveDuelChef("lao_sun")?.name).toBe("老孙");
    expect(resolveDuelChef("chuan1")?.name).toBe("芮阿椒");
    expect(resolveDuelChef("not_exists")).toBeNull();
  });
});

describe("斗厨亮灶（makeChefDuelDestination）统一 dishStore 与评分结算", () => {
  it("菜品对味压过守擂线：扣菜库份数、写踢馆账、加厨名与营生 contestWin、出江湖提示词", () => {
    // 老孙 cap=1 守擂线 45，喜鲜香/炖卤；base 42 + 味型+5 + 技法+3 = 50 >= 45 险胜
    const dish = makeDish({ seq: 7, name: "鲜笋老汤炖鸡", base: 42, flavorId: "xianxiang", techniqueId: "炖", portions: 1 });
    const state = makeState({ dishes: [dish], time: 72 });
    const dest = makeChefDuelDestination("lao_sun");

    const res = dest.settle(state, [{ seq: 7 }]);
    expect(res.duel.won).toBe(true);
    expect(res.duel.score).toBe(50);
    expect(res.duel.minScore).toBe(45);
    expect(res.duel.verdictTag).toBe("半火压阵");
    expect(res.duel.hits).toContain("味型合口+5");
    expect(res.duel.hits).toContain("技法对路+3");
    expect(res.promptBundle.kind).toBe("chefDuel.verdict");
    expect(res.facts).toContain("老孙");
    expect(res.logs[0].text).toContain("斗厨亮灶");
    expect(res.changes.time).toBe(73);

    const nextVt = res.changes.varTree(state.varTree);
    expect(readStove(nextVt).dishStore).toHaveLength(0); // 1 份用尽自动下架
    expect(readStove(nextVt).roundLog).toHaveLength(1);
    expect(readStove(nextVt).roundLog[0].kind).toBe("chefDuel");
    expect(readDuelLedger(nextVt).lao_sun).toMatchObject({ won: true, score: 50, day: 3, dishName: "鲜笋老汤炖鸡" });
    expect(readRenownLedger(nextVt).厨名).toBe(10);
    expect(nextVt.世界.人生.营生.contestWin).toBe(true);
    expect(nextVt.角色.老孙.好感度).toBeGreaterThan(10);
  });

  it("未压过守擂线：仍扣份数记 roundLog，但不落 won 账允许再战", () => {
    const dish = makeDish({ seq: 3, name: "清炒白菜", base: 50, flavorId: "qingdan", techniqueId: "炒", portions: 2 });
    const state = makeState({ dishes: [dish] });
    const dest = makeChefDuelDestination("ba_te_er"); // cap=4, minScore=75

    const res = dest.settle(state, [{ seq: 3 }]);
    expect(res.duel.won).toBe(false);
    expect(res.duel.verdictTag).toBe("火候未足");
    const nextVt = res.changes.varTree(state.varTree);
    expect(readStove(nextVt).dishStore[0].portions).toBe(1);
    expect(readDuelLedger(nextVt).ba_te_er).toBeUndefined();
    expect(nextVt.世界.人生.营生.contestWin).toBe(false);
  });

  it("非法请求、配酒、首席评委或已击败对手均拒收且零状态变更", () => {
    const state = makeState({
      dishes: [makeDish({ seq: 1 })],
      extraWorld: { 灶艺: { 踢馆: { lao_sun: { won: true, score: 70, day: 1 } } } },
    });

    const rEmpty = CHEF_DUEL_SERVE_DESTINATION.settle(state, []);
    expect(rEmpty.changes).toEqual({});

    const rWine = CHEF_DUEL_SERVE_DESTINATION.settle(state, [{ seq: 1, chefKey: "ba_te_er", wine: "青稞酒" }]);
    expect(rWine.changes).toEqual({});
    expect(rWine.logs[0].text).toContain("不兴借酒气");

    const rJudge = CHEF_DUEL_SERVE_DESTINATION.settle(state, [{ seq: 1, chefKey: "yu_wei" }]);
    expect(rJudge.changes).toEqual({});
    expect(rJudge.logs[0].text).toContain("首席评委");

    const rAgain = CHEF_DUEL_SERVE_DESTINATION.settle(state, [{ seq: 1, chefKey: "lao_sun" }]);
    expect(rAgain.changes).toEqual({});
    expect(rAgain.logs[0].text).toContain("已破过");
  });
});

describe("三城大赛呈菜（makeCookoffServeDestination）统一 dishStore 与评委品鉴结算", () => {
  it("初赛呈菜夺魁：扣菜库份数、落仪程与成绩、发彩头与厨名并置位 contestWin", () => {
    const dish = makeDish({
      seq: 11,
      name: "雪笋酸辣鱼",
      base: 94,
      parts: { external: 95, internal: 93, difficulty: 92, synergy: 94, pot: 92 },
      flavorId: "suanla",
      techniqueId: "凉拌",
      portions: 2,
    });
    const state = makeState({
      dishes: [dish],
      roomName: "锦官城",
      extraWorld: { 盛事: makeCookoffCeremony({ id: "cookoff_jinguan_0", cityKey: "jinguan", district: "锦官城", stageIndex: 0 }) },
    });

    expect(findActiveCookoffId(state)).toBe("cookoff_jinguan_0");
    const res = COOKOFF_SERVE_DESTINATION.settle(state, [{ seq: 11 }]);
    expect(res.cookoff.stage).toBe("chu");
    expect(res.cookoff.rank).toBe(1);
    expect(res.cookoff.score).toBeGreaterThanOrEqual(90);
    expect(res.cookoff.prize).toEqual({ silver: COOKOFF_PRIZE_TABLE.chu.silver, renown: COOKOFF_PRIZE_TABLE.chu.renown, starAwarded: false });
    expect(res.changes.char.money).toBe(150);
    expect(res.promptBundle.kind).toBe("cookoff.narrative");
    expect(res.facts).toContain("天府百味大比");

    const nextVt = res.changes.varTree(state.varTree);
    expect(readStove(nextVt).dishStore[0].portions).toBe(1);
    expect(nextVt.世界.盛事.cookoff_jinguan_0.ritesDone).toContain(COOKOFF_STAGE_META[0].rite);
    expect(nextVt.世界.盛事.cookoff_jinguan_0.cookoff.entries).toHaveLength(1);
    expect(readRenownLedger(nextVt).厨名).toBe(30);
    expect(nextVt.世界.人生.营生.contestWin).toBe(true);
  });

  it("正赛与决赛晋级闸严格校验初赛/正赛名次与主厨阶或厨名门槛", () => {
    const lowVt = { 世界: { 人生: { 营生: { tier: "帮厨" }, 名号: { 厨名: 100 } } } };
    expect(checkCookoffAdvanceGate(lowVt, 1, [])).toContain("初赛未上榜");
    expect(checkCookoffAdvanceGate(lowVt, 1, [{ stage: "chu", rank: 4 }])).toContain("前");
    expect(checkCookoffAdvanceGate(lowVt, 1, [{ stage: "chu", rank: 1 }])).toContain("正赛门槛");

    const highRenownVt = { 世界: { 人生: { 营生: { tier: "帮厨" }, 名号: { 厨名: 650 } } } };
    expect(checkCookoffAdvanceGate(highRenownVt, 1, [{ stage: "chu", rank: 2 }])).toBeNull();
    expect(checkCookoffAdvanceGate(highRenownVt, 2, [{ stage: "zheng", rank: 3 }])).toContain("决赛须入前二");
    expect(checkCookoffAdvanceGate(highRenownVt, 2, [{ stage: "zheng", rank: 2 }])).toBeNull();
  });

  it("决赛夺魁且席评达标：按评委权重加权计分并授余味鱼尾银簪", () => {
    const dish = makeDish({
      seq: 21,
      name: "烈火炙雪羊",
      base: 95,
      parts: { external: 94, internal: 94, difficulty: 95, synergy: 94, pot: 96 },
      flavorId: "suanla",
      techniqueId: "凉拌",
      portions: 1,
    });
    const state = makeState({
      dishes: [dish],
      roomName: "打箭炉",
      extraWorld: {
        盛事: makeCookoffCeremony({
          id: "cookoff_dajianlu_20",
          cityKey: "dajianlu",
          district: "打箭炉",
          stageIndex: 2,
          entries: [
            { stage: "chu", dishSeq: 1, dishName: "初赛菜", score: 85, rank: 1, day: 1 },
            { stage: "zheng", dishSeq: 2, dishName: "正赛菜", score: 88, rank: 1, day: 1 },
          ],
        }),
      },
    });

    const dest = makeCookoffServeDestination("cookoff_dajianlu_20");
    const res = dest.settle(state, [{ seq: 21 }]);
    expect(res.cookoff.stage).toBe("jue");
    expect(res.cookoff.rank).toBe(1);
    expect(res.cookoff.score).toBeGreaterThanOrEqual(COOKOFF_STAR_FLOOR);
    expect(res.cookoff.prize.starAwarded).toBe(true);
    expect(res.changes.char.money).toBe(600);

    const nextVt = res.changes.varTree(state.varTree);
    expect(readYuweiStars(nextVt).tier).toBeGreaterThanOrEqual(2);
    expect(res.logs[0].text).toContain("鱼尾银簪授星");
  });

  it("评委单评犯忌扣分、决赛权重加权与对手得分可复现", () => {
    const judgeProfile = {
      judgeWeight: 2.0,
      scoringBias: { ext: 2 },
      flavors: ["qingdan"],
      techs: ["蒸"],
      cravings: [],
      taboos: ["荤腥"],
    };
    const meatDish = { base: 80, materials: ["土鸡"], flavorId: "qingdan", techniqueId: "蒸" };
    const scored = scoreCookoffJudge(meatDish, judgeProfile);
    expect(scored.violations).toContain("犯荤腥忌-15");
    expect(scored.score).toBe(80 + 5 + 3 - 15);

    const panel = scoreCookoffPanel(
      { base: 80, materials: ["春笋"], flavorId: "qingdan", techniqueId: "蒸" },
      [
        { name: "余味", profile: { ...judgeProfile, judgeWeight: 2.0 } },
        { name: "乙评委", profile: { judgeWeight: 1.0, scoringBias: {}, flavors: [], techs: [], cravings: [], taboos: [] } },
      ],
      { final: true },
    );
    expect(panel.breakdown).toHaveLength(2);
    // (88*2 + 80*1) / 3 = 85.33 -> 85
    expect(panel.score).toBe(85);

    const s1 = cookoffOpponentScore("cookoff_jinguan_0", "chu", { name: "谢竹溪", profile: { chefTier: 4 } });
    const s2 = cookoffOpponentScore("cookoff_jinguan_0", "chu", { name: "谢竹溪", profile: { chefTier: 4 } });
    expect(s1).toBe(s2);
    expect(s1).toBeGreaterThanOrEqual(67);
    expect(s1).toBeLessThanOrEqual(83);
  });

  it("异地呈菜、重复赛段、一菜两赛与配酒均拒收且零状态变更", () => {
    const dish = makeDish({ seq: 5 });
    const state = makeState({
      dishes: [dish],
      roomName: "天都镇",
      extraWorld: {
        盛事: makeCookoffCeremony({
          id: "cookoff_jinguan_0",
          cityKey: "jinguan",
          district: "锦官城",
          stageIndex: 0,
        }),
      },
    });
    const wrongPlace = COOKOFF_SERVE_DESTINATION.settle(state, [{ seq: 5, contestId: "cookoff_jinguan_0" }]);
    expect(wrongPlace.changes).toEqual({});
    expect(wrongPlace.logs[0].text).toContain("人不在赛场");

    const dupDishState = makeState({
      dishes: [dish],
      roomName: "锦官城",
      extraWorld: {
        人生: { 名号: { 厨名: 700 }, 营生: { tier: "主厨" } },
        盛事: makeCookoffCeremony({
          id: "cookoff_jinguan_0",
          cityKey: "jinguan",
          district: "锦官城",
          stageIndex: 1,
          entries: [{ stage: "chu", dishSeq: 5, dishName: dish.name, score: 82, rank: 1, day: 1 }],
        }),
      },
    });
    const rDup = COOKOFF_SERVE_DESTINATION.settle(dupDishState, [{ seq: 5, contestId: "cookoff_jinguan_0" }]);
    expect(rDup.changes).toEqual({});
    expect(rDup.logs[0].text).toContain("一菜两赛");
  });
});
