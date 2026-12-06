// PAOMA-4a features：比武决赛胜负补记赛绩、联赛事实行、伤退骑手不上场。
import { describe, expect, it } from "vitest";
import { recordWubiFinal, readPaomaRecords, leagueFactLine, judgeContest, settleEnterContest } from "./logic.js";
import { fieldStates } from "../../domain/rules/festival/paomaLeague.js";
import { rollHorse } from "../../domain/rules/festival/horseStable.js";
import { getPaomaCycleInfo } from "../../domain/rules/festival/paomaSchedule.js";

const at = (monthIndex, hour) => (monthIndex * 30 - 1) * 24 + hour;
const apply = (state, r) => {
  const next = { ...state };
  for (const [k, v] of Object.entries(r.changes || {})) next[k] = typeof v === "function" ? v(state[k]) : v;
  return next;
};
const wubiBook = (m, entry) => ({ 世界: { 跑马赛绩: { [m]: { wubi: entry } } } });

describe("比武决赛胜负补记赛绩", () => {
  const m = 2;
  const base = { time: at(m, 19), varTree: wubiBook(m, { day: 59, reachedFinal: true, injury: 6, rounds: [] }) };

  it("进了决赛：胜记 finalWin=true，负记 false，原条目保留", () => {
    const won = apply(base, recordWubiFinal(base, true));
    expect(readPaomaRecords(won.varTree)[m].wubi).toEqual({ day: 59, reachedFinal: true, injury: 6, rounds: [], finalWin: true });
    const lost = apply(base, recordWubiFinal(base, false));
    expect(readPaomaRecords(lost.varTree)[m].wubi.finalWin).toBe(false);
  });

  it("每届只记一次；未进决赛/无账不写", () => {
    const won = apply(base, recordWubiFinal(base, true));
    expect(recordWubiFinal(won, false).changes).toEqual({});
    expect(recordWubiFinal({ ...base, varTree: wubiBook(m, { reachedFinal: false }) }, true).changes).toEqual({});
    expect(recordWubiFinal({ time: at(m, 19), varTree: {} }, true).changes).toEqual({});
  });

  it("写函数按最新账再验：期间已记过则原样返回", () => {
    const r = recordWubiFinal(base, true);
    const already = wubiBook(m, { reachedFinal: true, finalWin: false });
    expect(r.changes.varTree(already)).toBe(already);
  });
});

describe("联赛事实行", () => {
  it("无账：本季尚无积分；有往届夺魁：给出积分与名次", () => {
    expect(leagueFactLine({ time: at(1, 8), varTree: {} })).toBe("联赛：第 1 季第 1/12 届，赛前你本季尚无积分"); // 首届赛前无往届，无领跑
    const vt = { 世界: { 跑马赛绩: { 1: { saima: { score: 90, win: true } } } } };
    expect(leagueFactLine({ time: at(2, 8), varTree: vt })).toMatch(/第 2\/12 届，赛前你 10 分，第 \d+ 名/);
  });

  it("参赛 facts 带联赛行", () => {
    const s = {
      time: at(1, 13), flags: [], inv: [], questProgress: {}, varTree: {},
      char: { money: 100, special: {} }, room: { name: "后山平台", npcs: [] }, innerRoomName: "跑马场",
    };
    expect(settleEnterContest(s, "shuaijiao").facts).toContain("联赛：第 1 季");
  });
});

describe("四段跑马：伤退骑手不上场", () => {
  it("白玛次仁伤退的那届，同场无他、不会被他使绊子，facts 记伤退", () => {
    const m = Array.from({ length: 400 }, (_, i) => i + 1)
      .find((k) => fieldStates("saima", k, {}).find((st) => st.npcId === "resident_baimaciren").withdrawn);
    expect(m).toBeTruthy();
    const h = rollHorse("paoma4|t", "马帮", [50, 50]);
    const s = {
      time: at(m, 8), flags: [], inv: [], questProgress: {},
      char: { money: 100, special: { 身法: 0 } }, room: { name: "后山平台", npcs: [] }, innerRoomName: "跑马场",
      varTree: { 世界: { 马厩: { horses: [h], active: h.id } } },
    };
    expect(getPaomaCycleInfo(s.time)).toMatchObject({ monthIndex: m, phase: "active" });
    const j = judgeContest(s, "saima", { tactics: Array(4).fill("qiangdao") });
    expect(j.field).not.toContain("白玛次仁");
    expect(j.trips).toEqual([]);
    expect(settleEnterContest(s, "saima", { tactics: Array(4).fill("qiangdao") }).facts).toContain("伤退未到：白玛次仁");
  });
});
