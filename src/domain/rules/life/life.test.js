// LIFE-1 行为级单测：名号五档边界与硬顶、厨行五阶晋升线、人情账记还/滚动上限/
// 只收不还按日回落、旧档无字段不炸。阈值全读模块常量，不写魔法数副本。
import { describe, it, expect } from "vitest";
import {
  RENOWN_KINDS, RENOWN_CAP, RENOWN_TIERS,
  readRenownLedger, renownTierOf, addRenown, renownTierUp,
} from "./renown.js";
import {
  LIVELIHOOD_STAGES, PROMOTION_REQS,
  readLivelihood, livelihoodRank, dishAvgOf, recordHelpedSession, recordDish,
  checkPromotion, promoteLivelihood,
} from "./livelihood.js";
import {
  FAVOR_CAP, FAVOR_GRACE_DAYS, FAVOR_DECAY_TRIGGER, FAVOR_DECAY_DAILY_CAP, PLAYER_ID,
  readFavorLedger, recordFavor, settleFavor, playerDebtsTo, overdueDebts, favorDecayOf,
} from "./favorLedger.js";
import { lifeFavorDecayRule } from "./lifeRules.js";

describe("三条名号（renown）", () => {
  it("旧档无字段不炸：空 varTree 三条皆 0、籍籍无名", () => {
    const l = readRenownLedger({});
    expect(l).toEqual({ 侠名: 0, 厨名: 0, 商名: 0 });
    expect(renownTierOf(l.侠名).label).toBe("籍籍无名");
    expect(readRenownLedger(null)).toEqual(l);
    expect(readRenownLedger({ 世界: { 人生: { 名号: { 侠名: "abc" } } } }).侠名).toBe(0);
  });

  it("五档边界：99 小有名前、100 恰升档、649/650、999/1000 顶档", () => {
    expect(renownTierOf(0).index).toBe(0);
    expect(renownTierOf(99).label).toBe("籍籍无名");
    expect(renownTierOf(100).label).toBe("小有名气");
    expect(renownTierOf(299).label).toBe("小有名气");
    expect(renownTierOf(300).label).toBe("一方名手");
    expect(renownTierOf(649).label).toBe("一方名手");
    expect(renownTierOf(650).label).toBe("名动川西");
    expect(renownTierOf(999).label).toBe("名动川西");
    expect(renownTierOf(1000).label).toBe("一代宗师");
    expect(renownTierOf(1000).atCap).toBe(true);
    expect(renownTierOf(0).nextFloor).toBe(RENOWN_TIERS[1].floor);
    expect(renownTierOf(1000).nextFloor).toBe(null);
  });

  it("硬顶防通胀：1000 再+500 仍是 1000；负分不穿零", () => {
    let l = { 侠名: 950, 厨名: 0, 商名: 0 };
    l = addRenown(l, "侠名", 500);
    expect(l.侠名).toBe(RENOWN_CAP);
    l = addRenown(l, "侠名", 500);
    expect(l.侠名).toBe(RENOWN_CAP);
    l = addRenown({ 侠名: 30, 厨名: 0, 商名: 0 }, "侠名", -50);
    expect(l.侠名).toBe(0);
  });

  it("三条独立累计互不影响；未知名号 throw", () => {
    let l = { 侠名: 0, 厨名: 0, 商名: 0 };
    l = addRenown(l, "厨名", 120);
    expect(l.厨名).toBe(120);
    expect(l.侠名).toBe(0);
    expect(l.商名).toBe(0);
    expect(() => addRenown(l, "赌名", 5)).toThrow();
  });

  it("升档检测：跨档报升档、未跨档 null、降分 null", () => {
    const up = renownTierUp({ 侠名: 90 }, { 侠名: 105 }, "侠名");
    expect(up).toEqual({ kind: "侠名", from: "籍籍无名", to: "小有名气", index: 1 });
    expect(renownTierUp({ 侠名: 100 }, { 侠名: 199 }, "侠名")).toBe(null);
    expect(renownTierUp({ 侠名: 200 }, { 侠名: 100 }, "侠名")).toBe(null);
  });
});

describe("厨行五阶营生（livelihood）", () => {
  const blank = () => readLivelihood({});

  it("旧档无字段不炸：默认一阶学徒、计数清零、非法 stage 夹回学徒", () => {
    const l = blank();
    expect(l.stage).toBe("学徒");
    expect(livelihoodRank(l)).toBe(1);
    expect(l.helped).toBe(0);
    expect(readLivelihood({ 世界: { 人生: { 营生: { stage: "灶神" } } } }).stage).toBe("学徒");
  });

  it("学徒→帮厨：帮厨席次与刀法双门槛，缺一不进", () => {
    let l = blank();
    for (let i = 0; i < PROMOTION_REQS.helpedSessions - 1; i++) l = recordHelpedSession(l);
    let chk = checkPromotion(l, { arts: { 刀法: PROMOTION_REQS.knifeArtMin } });
    expect(chk.can).toBe(false); // 差 1 席
    l = recordHelpedSession(l);
    chk = checkPromotion(l, { arts: { 刀法: PROMOTION_REQS.knifeArtMin - 1 } });
    expect(chk.can).toBe(false); // 刀法差 1
    chk = checkPromotion(l, { arts: { 刀法: PROMOTION_REQS.knifeArtMin } });
    expect(chk.can).toBe(true);
    expect(chk.next).toBe("帮厨");
    const promoted = promoteLivelihood(l, { arts: { 刀法: PROMOTION_REQS.knifeArtMin } });
    expect(promoted.stage).toBe("帮厨");
    expect(livelihoodRank(promoted)).toBe(2);
  });

  it("帮厨→掌勺：30 道且均分≥60；均分不够不进", () => {
    let l = { ...blank(), stage: "帮厨" };
    for (let i = 0; i < PROMOTION_REQS.independentDishes - 1; i++) l = recordDish(l, PROMOTION_REQS.dishAvgScore + 1);
    expect(checkPromotion(l).can).toBe(false); // 29 道
    l = recordDish(l, 0); // 第 30 道 0 分——均分被拉低
    expect(l.dishes).toBe(PROMOTION_REQS.independentDishes);
    const avg = dishAvgOf(l);
    expect(avg).toBeLessThan(PROMOTION_REQS.dishAvgScore);
    expect(checkPromotion(l).can).toBe(false);
    // 补高分把均分抬过线
    l = { ...l, dishScoreTotal: PROMOTION_REQS.dishAvgScore * l.dishes };
    expect(dishAvgOf(l)).toBe(PROMOTION_REQS.dishAvgScore);
    expect(checkPromotion(l).can).toBe(true);
    expect(promoteLivelihood(l).stage).toBe("掌勺");
  });

  it("掌勺→主厨：名厨认可或斗厨胜，有其一即过", () => {
    const base = { ...blank(), stage: "掌勺" };
    expect(checkPromotion(base).can).toBe(false);
    expect(promoteLivelihood({ ...base, masterApproval: true }).stage).toBe("主厨");
    expect(promoteLivelihood({ ...base, contestWin: true }).stage).toBe("主厨");
  });

  it("主厨→宗师：厨名达名动川西档线；宗师顶阶不再晋升", () => {
    const base = { ...blank(), stage: "主厨" };
    expect(checkPromotion(base, { renown: PROMOTION_REQS.renownForGrandmaster - 1 }).can).toBe(false);
    expect(promoteLivelihood(base, { renown: PROMOTION_REQS.renownForGrandmaster }).stage).toBe("宗师");
    const gm = { ...blank(), stage: "宗师" };
    const chk = checkPromotion(gm, { renown: 1000 });
    expect(chk.can).toBe(false);
    expect(chk.next).toBe(null);
    expect(promoteLivelihood(gm, { renown: 1000 }).stage).toBe("宗师");
  });

  it("条件不满足时 promote 原样返回（不偷跑）", () => {
    const l = blank();
    expect(promoteLivelihood(l)).toBe(l);
  });
});

describe("人情账（favorLedger）", () => {
  const DAY = 100;

  it("记账字段规范：weight 夹 [1,3]、缺斤短两 throw、坏账滤掉", () => {
    let l = [];
    l = recordFavor(l, { from: "老孙", to: PLAYER_ID, kind: "gift", weight: 99, day: DAY });
    expect(l[0].weight).toBe(3);
    expect(l[0].settled).toBe(false);
    l = recordFavor(l, { from: "老孙", to: PLAYER_ID, kind: "loan", weight: 0, day: DAY });
    expect(l[1].weight).toBe(1);
    expect(() => recordFavor(l, { from: "老孙", to: PLAYER_ID, kind: "偷", day: 1 })).toThrow();
    expect(() => recordFavor(l, { from: "", to: PLAYER_ID, kind: "gift" })).toThrow();
    expect(readFavorLedger({ 世界: { 人情: "bad" } })).toEqual([]);
    expect(readFavorLedger({ 世界: { 人情: [{ from: "x" }, null, { from: "a", to: "b", kind: "gift" }] } }).length).toBe(1);
  });

  it("还账：方向+种类匹配才结，settle 幂等", () => {
    let l = [];
    l = recordFavor(l, { from: "老孙", to: PLAYER_ID, kind: "gift", day: DAY });
    l = recordFavor(l, { from: "老孙", to: PLAYER_ID, kind: "loan", day: DAY });
    l = recordFavor(l, { from: "才旦", to: PLAYER_ID, kind: "gift", day: DAY });
    l = settleFavor(l, { from: "老孙", to: PLAYER_ID, kind: "gift" });
    expect(l[0].settled).toBe(true);
    expect(l[1].settled).toBe(false); // loan 未结
    expect(l[2].settled).toBe(false); // 才旦未结
    expect(playerDebtsTo(l, "老孙").length).toBe(1);
    expect(settleFavor(l, { from: "不存在", to: PLAYER_ID })).toBe(l);
  });

  it("滚动上限：超 CAP 先挤已结清旧账，再挤最旧账，绝不超 CAP", () => {
    let l = [];
    for (let i = 0; i < FAVOR_CAP; i++) l = recordFavor(l, { from: `甲${i}`, to: PLAYER_ID, kind: "gift", day: i });
    expect(l.length).toBe(FAVOR_CAP);
    // 把最旧两笔结清，再加两笔——挤掉的应是已结清的
    l = settleFavor(l, { from: "甲0", to: PLAYER_ID });
    l = settleFavor(l, { from: "甲1", to: PLAYER_ID });
    l = recordFavor(l, { from: "新1", to: PLAYER_ID, kind: "gift", day: 999 });
    expect(l.length).toBe(FAVOR_CAP);
    expect(l.some((e) => e.from === "甲0")).toBe(false);
    expect(l.some((e) => e.from === "甲1")).toBe(true); // 第二笔 settled 还在（只挤一笔）
    // 全未结清时挤最旧
    let l2 = [];
    for (let i = 0; i < FAVOR_CAP + 5; i++) l2 = recordFavor(l2, { from: `乙${i}`, to: PLAYER_ID, kind: "gift", day: i });
    expect(l2.length).toBe(FAVOR_CAP);
    expect(l2.some((e) => e.from === "乙0")).toBe(false);
  });

  it("宽限期：未满 GRACE 天不算逾期；playerDebtsTo 只数未结", () => {
    let l = [];
    l = recordFavor(l, { from: "老孙", to: PLAYER_ID, kind: "help", weight: 2, day: DAY });
    // 宽限期内
    expect(overdueDebts(l, DAY + FAVOR_GRACE_DAYS - 1).size).toBe(0);
    // 恰满宽限期算逾期
    const od = overdueDebts(l, DAY + FAVOR_GRACE_DAYS);
    expect(od.get("老孙")).toEqual({ weight: 2, count: 1, oldestDay: DAY });
    // 结清后不再逾期
    l = settleFavor(l, { from: "老孙", to: PLAYER_ID });
    expect(overdueDebts(l, DAY + FAVOR_GRACE_DAYS + 99).size).toBe(0);
  });

  it("只收不还回落：交好线以上才扣、按 weight 合计、日封顶、不抹低于 0", () => {
    let l = [];
    l = recordFavor(l, { from: "老孙", to: PLAYER_ID, kind: "gift", weight: 2, day: DAY });
    l = recordFavor(l, { from: "老孙", to: PLAYER_ID, kind: "loan", weight: 3, day: DAY });
    l = recordFavor(l, { from: "才旦", to: PLAYER_ID, kind: "gift", weight: 1, day: DAY });
    const day = DAY + FAVOR_GRACE_DAYS + 10;
    // 好感不足交好线：不扣
    expect(favorDecayOf(l, day, { 老孙: FAVOR_DECAY_TRIGGER - 1, 才旦: 80 })).toEqual({ 才旦: 1 });
    // 老孙 weight 合计 5 但日封顶
    const out = favorDecayOf(l, day, { 老孙: 80, 才旦: 80 });
    expect(out.老孙).toBe(FAVOR_DECAY_DAILY_CAP);
    expect(out.才旦).toBe(1);
    // 恰在交好线也扣、线下 1 分不扣；回落量永不超当前好感（min 含 favor 项）
    expect(favorDecayOf(l, day, { 才旦: FAVOR_DECAY_TRIGGER }).才旦).toBe(1);
    expect(favorDecayOf(l, day, { 才旦: FAVOR_DECAY_TRIGGER - 1 }).才旦).toBe(undefined);
    // 非玩家方向的账不影响玩家回落
    const l2 = recordFavor([], { from: PLAYER_ID, to: "老孙", kind: "gift", weight: 3, day: DAY });
    expect(favorDecayOf(l2, day, { 老孙: 99 })).toEqual({});
  });
});

describe("人情回落世界规则（lifeFavorDecayRule）", () => {
  const mkState = (vt, time = 24 * 200) => ({ time, varTree: vt });
  const DAY0 = 100;

  it("旧档无人情账/无角色表不炸不变更", () => {
    expect(lifeFavorDecayRule.run(mkState({}), {})).toBe(null);
    expect(lifeFavorDecayRule.run(mkState({ 世界: {} }), {})).toBe(null);
  });

  it("firstRun 不落账（防建档即扣）", () => {
    const vt = { 世界: { 人情: [{ from: "老孙", to: PLAYER_ID, kind: "gift", weight: 2, day: DAY0, settled: false }] }, 角色: { 老孙: { 好感度: 80 } } };
    expect(lifeFavorDecayRule.run(mkState(vt), { firstRun: true })).toBe(null);
  });

  it("逾期+交好：按日扣好感且不破坏账上其他键", () => {
    const vt = {
      世界: { 人情: [{ from: "老孙", to: PLAYER_ID, kind: "gift", weight: 2, day: DAY0, reason: "随礼", settled: false }] },
      角色: { 老孙: { 好感度: 80, 已亲密: true }, 才旦: { 好感度: 50 } },
    };
    const result = lifeFavorDecayRule.run(mkState(vt), {});
    expect(result).toBeTruthy();
    const next = result.changes.varTree(vt);
    expect(next.角色.老孙.好感度).toBe(80 - 2);
    expect(next.角色.老孙.已亲密).toBe(true);
    expect(next.角色.才旦.好感度).toBe(50);
    expect(next.世界.人情).toBe(vt.世界.人情); // 账本身不动
  });

  it("宽限内/已结清/低好感三不扣", () => {
    const recent = 200 - 5; // 记账日离当前不足 GRACE
    const vt = {
      世界: { 人情: [
        { from: "甲", to: PLAYER_ID, kind: "gift", weight: 2, day: recent, settled: false },
        { from: "乙", to: PLAYER_ID, kind: "gift", weight: 2, day: DAY0, settled: true },
        { from: "丙", to: PLAYER_ID, kind: "gift", weight: 2, day: DAY0, settled: false },
      ] },
      角色: { 甲: { 好感度: 90 }, 乙: { 好感度: 90 }, 丙: { 好感度: 30 } },
    };
    expect(lifeFavorDecayRule.run(mkState(vt), {})).toBe(null);
  });
});
