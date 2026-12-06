// feastBanquet 行为回归：三巡只认真做菜、mark 单调推进、逐人计分、旧档不炸。
import { describe, expect, it } from "vitest";
import {
  banquetOf, roundDishes, scoreBanquetRound, advanceBanquet,
  BANQUET_ROUNDS, DISHES_PER_ROUND,
} from "./feastBanquet.js";

describe("banquetOf / roundDishes", () => {
  it("旧档无 banquet 字段不炸，mark 回落到 dishSeqMark", () => {
    expect(banquetOf({})).toMatchObject({ round: 0, mark: 0, history: [] });
    expect(banquetOf({ cast: { dishSeqMark: 7 } }).mark).toBe(7);
    expect(banquetOf(null).round).toBe(0);
  });

  it("只认 seq 晚于 mark 且本据点灶上的菜，至多三道，先做的先上", () => {
    const dishes = [
      { seq: 1, district: "鱼定村", name: "旧菜" },     // mark 前不算
      { seq: 3, district: "锦官城", name: "他处菜" },   // 异地不算
      { seq: 4, district: "鱼定村", name: "甲" },
      { seq: 6, district: "鱼定村", name: "乙" },
      { seq: 8, district: "鱼定村", name: "丙" },
      { seq: 9, district: "鱼定村", name: "丁" },       // 超每巡上限留到下一巡
    ];
    const round = roundDishes(dishes, 2, "鱼定村");
    expect(round.map((d) => d.name)).toEqual(["甲", "乙", "丙"]);
    expect(round.length).toBe(DISHES_PER_ROUND);
  });

  it("无 seq 旧流水条目不认（激活前旧菜口径同 requiresCook）", () => {
    const dishes = [{ district: "鱼定村", name: "无序号" }];
    expect(roundDishes(dishes, 0, "鱼定村")).toEqual([]);
  });
});

describe("scoreBanquetRound 同桌逐人", () => {
  const dishes = [
    { seq: 5, name: "笋汤", score: 60, techniqueId: "炖", flavorId: "qingdan", materials: ["熊猫笋"] },
  ];

  it("roundAvg 为各宾客均值，犯忌者入 offendedNames", () => {
    const result = scoreBanquetRound(dishes, [
      { name: "素客", npc: { name: "素客", likes: "喜食清淡", faction: "喇嘛庙" } },
      { name: "俗客", npc: { name: "俗客", likes: "" } },
    ]);
    expect(result.perDiner.length).toBe(2);
    const veg = result.perDiner.find((d) => d.name === "素客");
    // 素客：清淡命中+5、炖命中+3、素材不犯荤——offended false
    expect(veg.offended).toBe(false);
    expect(result.offendedNames).toEqual([]);
    expect(result.roundAvg).toBeGreaterThan(50);
  });

  it("荤菜上桌僧客犯忌、俗客照吃——同桌判定分离", () => {
    const meat = [{ seq: 5, name: "肉汤", score: 60, materials: ["牦牛腱子肉"] }];
    const result = scoreBanquetRound(meat, [
      { name: "僧客", npc: { name: "僧客", faction: "喇嘛庙" } },
      { name: "俗客", npc: { name: "俗客", likes: "" } },
    ]);
    expect(result.offendedNames).toEqual(["僧客"]);
    const monk = result.perDiner.find((d) => d.name === "僧客");
    const lay = result.perDiner.find((d) => d.name === "俗客");
    expect(monk.avg).toBeLessThan(lay.avg);
  });

  it("meterDelta 以 50 为基准分档，钳在 -10..+20", () => {
    const high = scoreBanquetRound([{ seq: 1, name: "x", score: 100, materials: [] }], [{ name: "甲", npc: null }]);
    expect(high.meterDelta).toBeLessThanOrEqual(20);
    expect(high.meterDelta).toBeGreaterThan(0);
    const low = scoreBanquetRound([{ seq: 1, name: "x", score: 10, materials: [] }], [{ name: "甲", npc: null }]);
    expect(low.meterDelta).toBeGreaterThanOrEqual(-10);
    expect(low.meterDelta).toBeLessThan(0);
  });
});

describe("advanceBanquet", () => {
  it("mark 单调推进到本巡最大 seq，round+1，history 留账", () => {
    const feast = { cast: { dishSeqMark: 2 }, banquet: { round: 1, mark: 4, history: [] } };
    const next = advanceBanquet(feast, {
      dishes: [{ seq: 5 }, { seq: 7 }],
      result: { roundAvg: 66.66, offendedNames: ["甲"] },
    });
    expect(next.round).toBe(2);
    expect(next.mark).toBe(7);
    expect(next.history[0]).toMatchObject({ round: 2, dishSeqs: [5, 7], offended: ["甲"] });
  });

  it("巡数封顶 BANQUET_ROUNDS", () => {
    const feast = { banquet: { round: BANQUET_ROUNDS, mark: 9, history: [] } };
    const next = advanceBanquet(feast, { dishes: [{ seq: 10 }], result: {} });
    expect(next.round).toBe(BANQUET_ROUNDS);
  });
});
