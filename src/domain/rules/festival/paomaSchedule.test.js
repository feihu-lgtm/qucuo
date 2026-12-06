// U6 行为测试：验收 C-1 周期 / C-2 门禁 / C-3 时段 / C-13 系统状态。
import { describe, expect, it } from "vitest";
import { getPaomaCycleInfo, buildPaomaPreHeatNote, PAOMA_TOWN_RUMORS } from "./paomaSchedule.js";
import { settleEnterContest, placeBet, settleInviteCompanion, settleNightTogether, pendingMidnightEvent } from "../../../features/festival/logic.js";
import { isContestOpen } from "./rules.js";
import { FESTIVAL_CONTESTS } from "../../data/festival/festivalData.js";

const t = (day, hour = 12) => (day - 1) * 24 + hour; // 第 N 天某时的 time 值

describe("C-1 周期：届数一套算法，子夜不跨 24 点", () => {
  it("第 23 天 prep/daysLeft 7，第 29 天 prep/1，第 30 天 active/届 1，第 31 天 idle/届 2，第 60 天 active/届 2", () => {
    expect(getPaomaCycleInfo(t(23))).toMatchObject({ phase: "prep", daysLeft: 7, monthIndex: 1 });
    expect(getPaomaCycleInfo(t(29))).toMatchObject({ phase: "prep", daysLeft: 1, monthIndex: 1 });
    expect(getPaomaCycleInfo(t(30))).toMatchObject({ phase: "active", daysLeft: 0, monthIndex: 1 });
    expect(getPaomaCycleInfo(t(31))).toMatchObject({ phase: "idle", monthIndex: 2 });
    expect(getPaomaCycleInfo(t(60))).toMatchObject({ phase: "active", monthIndex: 2 });
  });
  it("正日 23 时仍属当天（hour 23 不跨 24 点）", () => {
    const info = getPaomaCycleInfo(t(30, 23));
    expect(info.phase).toBe("active");
    expect(info.hour).toBe(23);
  });
  it("预热提示只作提示词：prep 有文、active 有文、idle 空串", () => {
    expect(buildPaomaPreHeatNote(t(25))).toContain("筹备周");
    expect(buildPaomaPreHeatNote(t(30))).toContain("正日");
    expect(buildPaomaPreHeatNote(t(10))).toBe("");
    expect(PAOMA_TOWN_RUMORS).toHaveLength(6);
  });
});

const mkState = (time, extra = {}) => ({
  time,
  flags: [],
  char: { money: 100, special: { 根骨: 5, 身法: 5, 膂力: 5, 智谋: 5, 口才: 5, 魅力: 5, 气运: 5 } },
  varTree: { 角色: { 梅朵: { 好感度: 80 } } },
  questProgress: {},
  room: { name: "后山平台", npcs: [] }, innerRoomName: "跑马场",
  ...extra,
});

describe("C-2 门禁：idle/prep 一律提示且 state 不变，active 才开闸", () => {
  const cases = [
    ["settleEnterContest", (st) => settleEnterContest(st, "saima")],
    ["placeBet", (st) => placeBet(st, "saima", "巴特尔", 10)],
    ["settleInviteCompanion", (st) => settleInviteCompanion(st, "梅朵")],
    ["settleNightTogether", (st) => settleNightTogether(st, "梅朵")],
  ];
  for (const [label, fn] of cases) {
    it(`${label}：idle（第 10 天）拒——有提示无 changes`, () => {
      const out = fn(mkState(t(10, 8)));
      expect(Object.keys(out.changes || {})).toHaveLength(0);
      expect(out.logs[0].text).toContain("跑马大会还有");
    });
    it(`${label}：prep（第 25 天）拒——筹备周提示`, () => {
      const out = fn(mkState(t(25, 8)));
      expect(Object.keys(out.changes || {})).toHaveLength(0);
      expect(out.logs[0].text).toContain("筹备周");
    });
  }
  it("active（第 30 天）settleEnterContest 开闸——有 changes 落旗", () => {
    const out = settleEnterContest(mkState(t(30, 8)), "saima");
    expect(out.changes).toBeTruthy();
    expect(out.changes.flags.some((f) => f.includes("saima"))).toBe(true);
  });
  it("pendingMidnightEvent：只在正日 23 时出事件", () => {
    expect(pendingMidnightEvent(mkState(t(30, 23)))).toBeTruthy();
    expect(pendingMidnightEvent(mkState(t(30, 22)))).toBeNull();
    expect(pendingMidnightEvent(mkState(t(29, 23)))).toBeNull(); // prep 23 时不出
    expect(pendingMidnightEvent(mkState(t(10, 23)))).toBeNull(); // idle 不出
  });
});

describe("C-3 时段：左闭右开与 main 一致", () => {
  it("10:59 能报名跑马，11:00 不能", () => {
    const c = FESTIVAL_CONTESTS.saima;
    expect(isContestOpen(c, 10)).toBe(true);
    expect(isContestOpen(c, 11)).toBe(false);
    // 行为级：active 日 11 时进场被时段拦
    const out = settleEnterContest(mkState(t(30, 11)), "saima");
    expect(Object.keys(out.changes || {})).toHaveLength(0);
    expect(out.logs[0].text).toContain("未开场");
  });
  it("15:59 能报名射箭，16:00 不能", () => {
    const c = FESTIVAL_CONTESTS.shejian;
    expect(isContestOpen(c, 15)).toBe(true);
    expect(isContestOpen(c, 16)).toBe(false);
  });
});
