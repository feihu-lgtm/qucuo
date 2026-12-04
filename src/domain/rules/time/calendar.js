// CAL-1 游戏历法唯一出处：一切「第几年 / 哪个节气 / 什么季节」都从 state.time 推导到这里。
//
// 口径（局势剧场双年线设计）：1 格 time = 1 个时辰格（24 格 = 1 天，与 memory/tally DAY_TURNS 同口径），
// 二十四节气 × 15 天 = 360 天一年；第 1 年终局（曲措八主）落在第 360 天，第 2 年到 720 天。
// 第 0 天即立春，四季各 6 个节气 / 90 天——春从立春起，与旧 evalWorld「day 0 起为春」的约定一致。
//
// 不在本模块的两套时间（刻意保留，不并账）：
//   · dailyShop 的节气大促按真实世界 UTC+8 日期换货——那是现实日历的每日商店，不是游戏内历法；
//   · 跑马大会每 30 天一届（paomaSchedule）——30 天 = 两个节气，与本历法整除对齐，无需改动。

export const HOURS_PER_DAY = 24;
export const DAYS_PER_TERM = 15;
export const SOLAR_TERMS = Object.freeze([
  "立春", "雨水", "惊蛰", "春分", "清明", "谷雨",
  "立夏", "小满", "芒种", "夏至", "小暑", "大暑",
  "立秋", "处暑", "白露", "秋分", "寒露", "霜降",
  "立冬", "小雪", "大雪", "冬至", "小寒", "大寒",
]);
export const TERMS_PER_YEAR = SOLAR_TERMS.length; // 24
export const DAYS_PER_YEAR = DAYS_PER_TERM * TERMS_PER_YEAR; // 360
const SEASONS = ["春", "夏", "秋", "冬"];

const toTime = (time) => Math.max(0, Math.floor(Number(time) || 0));

// 由 state.time 推出完整历法坐标。year 从 1 起数，其余下标从 0 起数。
export function calendarOf(time) {
  const t = toTime(time);
  const day = Math.floor(t / HOURS_PER_DAY);
  const dayOfYear = day % DAYS_PER_YEAR;
  const termIndex = Math.floor(dayOfYear / DAYS_PER_TERM);
  return {
    day,
    hour: t % HOURS_PER_DAY,
    year: Math.floor(day / DAYS_PER_YEAR) + 1,
    dayOfYear,
    termIndex,
    termName: SOLAR_TERMS[termIndex],
    dayInTerm: dayOfYear % DAYS_PER_TERM,
    season: SEASONS[Math.floor(termIndex / 6)],
  };
}

// 第 year 年第 termIndex 个节气首日零时的 time 值——剧情弧的 deadline 用它，不手算。
export function termStartTime(year, termIndex) {
  const y = Math.max(1, Math.floor(Number(year) || 1));
  const k = Math.min(TERMS_PER_YEAR - 1, Math.max(0, Math.floor(Number(termIndex) || 0)));
  return ((y - 1) * DAYS_PER_YEAR + k * DAYS_PER_TERM) * HOURS_PER_DAY;
}

// 节气序号的全局单调计数（第 1 年立春 = 0，第 2 年立春 = 24）——跨年比较「是否已过某节气」用它。
export function absoluteTermIndex(time) {
  const { year, termIndex } = calendarOf(time);
  return (year - 1) * TERMS_PER_YEAR + termIndex;
}
