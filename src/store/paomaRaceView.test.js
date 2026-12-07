// 切片 5·四段策略赛预估：与 judgeContest 同一入参同一结算函数；只算不写。
import { describe, expect, it } from "vitest";
import { RACE4_DEFAULT, RACE4_TACTIC_IDS, RACE4_TACTIC_INFO, previewRace4 } from "./paomaRaceView.js";
import { judgeContest } from "../features/festival/logic.js";

const state = (patch = {}) => ({ time: 0, char: { special: { 身法: 6, 体魄: 5, 智谋: 5, 气运: 5 } }, varTree: {}, flags: [], ...patch });

describe("previewRace4", () => {
  it("四段四择：逐段成功率阈值与段后体力；不是四段四择返回 null", () => {
    const p = previewRace4(state(), [...RACE4_DEFAULT]);
    expect(p.segments.map((s) => s.name)).toEqual(["起跑", "河滩", "山弯", "冲刺"]);
    expect(p.startStamina).toBe(50);
    expect(p.segments.map((s) => s.staminaAfter)).toEqual([42, 54, 46, 16]);
    expect(previewRace4(state(), ["steady", "inner", "sprint"])).toBeNull();
    expect(RACE4_TACTIC_IDS.map((id) => RACE4_TACTIC_INFO[id].label)).toEqual(["抢道", "跟风", "护马", "冲刺"]);
  });

  it("成功率与 judgeContest 正式结算同一阈值（同入参同函数，只差随机落点）", () => {
    const s = state();
    const tactics = ["genfeng", "huma", "genfeng", "genfeng"]; // 全非对抗段：不会被绊，体力走向与预估一致
    const p = previewRace4(s, tactics);
    const judged = judgeContest(s, "saima", { tactics });
    expect(judged.mode).toBe("four");
    expect(judged.segments.map((g) => g.rate)).toEqual(p.segments.map((g) => g.rate));
  });

  it("冲刺体力不足 30 必失手；河滩不护马提示撒瓦；对抗段才有使绊子风险", () => {
    const p = previewRace4(state(), ["chongci", "chongci", "qiangdao", "chongci"]);
    expect(p.segments[3]).toMatchObject({ forcedFail: true, rate: 0 });
    expect(p.segments[1].scatterRisk).toBe(25);
    expect(previewRace4(state(), ["genfeng", "huma", "genfeng", "genfeng"]).segments[1].scatterRisk).toBe(0);
    expect(p.trippers.length).toBeGreaterThan(0);
    expect(p.segments[0].tripRisk).toBeGreaterThan(0);
    expect(previewRace4(state(), [...RACE4_DEFAULT]).segments[0].tripRisk).toBe(0);
  });

  it("条件告警（Review 修）：起跑抢道若吃绊（体力 -10），冲刺段体力跌破 30 必失手；标明无绊估算", () => {
    const p = previewRace4(state(), ["qiangdao", "huma", "genfeng", "chongci"]);
    expect(p.estimate).toBe("无绊估算");
    expect(p.segments[3].forcedFail).toBe(false);
    expect(p.segments[3].tripWarnings).toEqual([{ from: "起跑", chance: p.segments[0].tripRisk, kind: "sprintFail" }]);
    expect(p.segments.slice(0, 3).every((seg) => seg.tripWarnings.length === 0)).toBe(true);
    expect(previewRace4(state(), [...RACE4_DEFAULT]).segments.every((seg) => seg.tripWarnings.length === 0)).toBe(true);
  });

  it("吃绊当段也判力竭（Review 修）：河滩抢道段后 22，当段吃绊即跌破 20，告警挂在河滩", () => {
    const p = previewRace4(state(), ["genfeng", "qiangdao", "huma", "genfeng"]);
    expect(p.segments[1].staminaAfter).toBe(22);
    expect(p.segments[1].tripWarnings).toEqual([{ from: "河滩", chance: p.segments[1].tripRisk, kind: "exhausted" }]);
  });

  it("末段跑完即终点不报力竭（Review 修）：起跑吃绊会让冲刺段后跌破 20，但不再告警", () => {
    const p = previewRace4(state(), ["qiangdao", "huma", "genfeng", "genfeng"]);
    expect(p.segments[3].staminaAfter).toBeLessThan(30);
    expect(p.segments[3].staminaAfter - 10).toBeLessThan(20);
    expect(p.segments[3].tripWarnings).toEqual([]);
  });

  it("只算不写：入参状态原样", () => {
    const s = state();
    const before = JSON.stringify(s);
    previewRace4(s, [...RACE4_DEFAULT]);
    expect(JSON.stringify(s)).toBe(before);
  });
});
