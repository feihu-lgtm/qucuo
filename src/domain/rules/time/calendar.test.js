import { describe, expect, it } from "vitest";
import { absoluteTermIndex, calendarOf, DAYS_PER_YEAR, SOLAR_TERMS, termStartTime } from "./calendar.js";
import { PAOMA_CYCLE_DAYS } from "../festival/paomaSchedule.js";

const T = (day, hour = 0) => day * 24 + hour;

describe("CAL-1 游戏历法", () => {
  it("360 天一年、24 节气、每节气 15 天，第 0 天立春", () => {
    expect(DAYS_PER_YEAR).toBe(360);
    expect(SOLAR_TERMS).toHaveLength(24);
    expect(calendarOf(0)).toMatchObject({ year: 1, dayOfYear: 0, termIndex: 0, termName: "立春", dayInTerm: 0, season: "春" });
    expect(calendarOf(T(14, 23))).toMatchObject({ termName: "立春", dayInTerm: 14, hour: 23 });
    expect(calendarOf(T(15))).toMatchObject({ termName: "雨水", dayInTerm: 0 });
    expect(calendarOf(T(359))).toMatchObject({ year: 1, termName: "大寒", season: "冬" });
    expect(calendarOf(T(360))).toMatchObject({ year: 2, dayOfYear: 0, termName: "立春" });
    expect(calendarOf(T(719))).toMatchObject({ year: 2, termName: "大寒" });
  });

  it("termStartTime 与 calendarOf 互逆；absoluteTermIndex 跨年单调", () => {
    for (const [y, k] of [[1, 0], [1, 23], [2, 5], [2, 23]]) {
      expect(calendarOf(termStartTime(y, k))).toMatchObject({ year: y, termIndex: k, dayInTerm: 0, hour: 0 });
    }
    expect(absoluteTermIndex(termStartTime(2, 0))).toBe(24);
    expect(absoluteTermIndex(termStartTime(2, 0) - 1)).toBe(23);
  });

  it("脏输入安全降级到第 0 格", () => {
    for (const bad of [undefined, null, NaN, -100, "x"]) expect(calendarOf(bad)).toMatchObject({ day: 0, year: 1 });
  });

  it("跑马 30 天一届与节气整除对齐（两届 = 四个节气，一年整 12 届）", () => {
    expect((PAOMA_CYCLE_DAYS * 2) % 15).toBe(0);
    expect(DAYS_PER_YEAR % PAOMA_CYCLE_DAYS).toBe(0);
  });
});
