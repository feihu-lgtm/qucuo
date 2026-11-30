// B15/I20：跨据点移动提示词必须写明随行者仅限队伍成员
import { describe, it, expect } from "vitest";
import { buildArrivalNote } from "./roundNotes.js";

describe("B15 随行约束注入", () => {
  it("跨据点移动：入场叙事带随行约束（非队员留原地/同行须邀同行）", () => {
    const note = buildArrivalNote({ isTalk: false, movingDir: "n", lockedDestName: "雅江", outerDepart: null, room: { name: "鱼定村" } });
    expect(note).toContain("随行约束");
    expect(note).toContain("不得写成跟随玩家同行");
    expect(note).toContain("萍水遭遇");
    expect(note).toContain("邀同行");
  });
  it("非移动/搭话回合零注入", () => {
    expect(buildArrivalNote({ isTalk: true, movingDir: "n", lockedDestName: "雅江", room: {} })).toBe("");
    expect(buildArrivalNote({ isTalk: false, movingDir: null, lockedDestName: null, room: {} })).toBe("");
  });
});
