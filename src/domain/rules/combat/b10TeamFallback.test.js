// B10：团战兜底叙事不再与系统事实行记两遍（I19）
import { describe, it, expect } from "vitest";
import { phraseNarration } from "./duelBrief.js";

describe("B10 团战兜底叙事", () => {
  it("团战 round（带 teamLines）兜底不复述逐击——只留事实行没有的 verdict", () => {
    const rounds = [
      { round: 5, teamLines: [{ teamText: "双子星铃以「回气」击向参昴", result: { worseName: "双子星铃" } }], text: "双子星铃以「回气」击向参昴，参昴以「双子星芒剑」相抗。（双子星铃吃亏）" },
    ];
    const out = phraseNarration(rounds);
    expect(out.rounds[0]).toBe("（双子星铃吃亏）");
    expect(out.rounds[0]).not.toContain("回气");
    // 无 verdict 的团战回合留空，全空则整体 null
    const noVerdict = phraseNarration([{ round: 1, teamLines: [{ teamText: "x", result: {} }], text: "复述" }]);
    expect(noVerdict).toBeNull();
  });
  it("单挑 round 的短语池散文兜底照旧保留", () => {
    const rounds = [{ round: 1, text: "陈尧天掌力推出，麻穴如同一道无形气墙" }];
    const out = phraseNarration(rounds);
    expect(out).toBeTruthy();
    expect(out.rounds[0]).toContain("麻穴");
  });
  it("混合队列：团战位留空、单挑位保留", () => {
    const rounds = [
      { round: 1, teamLines: [{ teamText: "x" }], text: "团战复述" },
      { round: 2, text: "单挑散文" },
    ];
    const out = phraseNarration(rounds);
    expect(out.rounds[0]).toBe("");
    expect(out.rounds[1]).toBe("单挑散文");
  });
});
