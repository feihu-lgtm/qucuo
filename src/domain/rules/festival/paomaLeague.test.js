// PAOMA-4a 十二届联赛与对手成长：每条规则与边界的行为级回归。
import { describe, expect, it } from "vitest";
import {
  LEAGUE_EDITIONS, LEAGUE_POINTS, PLAYER_KEY, FORM_GROWTH_MAX, seasonOf, seasonEditions, leagueSchedule,
  playerEntry, competitorState, fieldStates, npcScore, playerPlace, editionResults, seasonStandings, annualChampion,
} from "./paomaLeague.js";
import { PAOMA_LEAGUE_FIELDS, FESTIVAL_CONTESTS } from "../../data/festival/festivalData.js";
import { resolveNpcById } from "../npc/resolveNpcById.js";

const NPC = { name: "梅朵", npcId: "resident_meiduo", power: 8 };
const win = (contest, m, extra = {}) => ({ [m]: { [contest]: { day: m * 30 - 1, score: 90, win: true, ...extra } } });

describe("联赛参赛者全部真实存在", () => {
  it("八项各有 4~8 位参赛者，npcId 在名册里解析到同名人物", () => {
    expect(Object.keys(PAOMA_LEAGUE_FIELDS).sort()).toEqual(Object.keys(FESTIVAL_CONTESTS).sort());
    for (const [id, field] of Object.entries(PAOMA_LEAGUE_FIELDS)) {
      expect(field.length, id).toBeGreaterThanOrEqual(4);
      expect(field.length, id).toBeLessThanOrEqual(8);
      for (const p of field) expect(resolveNpcById(p.npcId)?.name, `${id}/${p.npcId}`).toBe(p.name);
    }
  });
});

describe("季与赛程", () => {
  it("12 届一季：第 1~12 届第 1 季，第 13 届起第 2 季；正日 = 届 × 30 天", () => {
    expect([seasonOf(1), seasonOf(12), seasonOf(13), seasonOf(0), seasonOf(undefined)]).toEqual([1, 1, 2, 1, 1]);
    expect(seasonEditions(2)).toEqual([13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24]);
    const sched = leagueSchedule(1);
    expect(sched).toHaveLength(LEAGUE_EDITIONS);
    expect(sched[0]).toMatchObject({ monthIndex: 1, round: 1, day: 30 });
    expect(sched[11]).toMatchObject({ monthIndex: 12, round: 12, day: 360 });
    expect(sched[0].contests).toEqual(Object.keys(PAOMA_LEAGUE_FIELDS));
  });
});

describe("对手成长与伤退", () => {
  it("同届同人同账结果一致", () => {
    expect(competitorState("saima", NPC, 7, {})).toEqual(competitorState("saima", NPC, 7, {}));
  });

  it("每 4 届成长 +1，封顶 +3", () => {
    expect([1, 4, 5, 9, 13, 60].map((m) => competitorState("saima", NPC, m, {}).growth)).toEqual([0, 0, 1, 2, 3, FORM_GROWTH_MAX]);
  });

  it("上届被玩家夺魁：本届全员憋劲 +1；未夺魁不加", () => {
    const base = competitorState("saima", NPC, 6, {});
    const rev = competitorState("saima", NPC, 6, win("saima", 5));
    expect(rev.revenge).toBe(true);
    expect(rev.form - base.form).toBe(1);
    expect(competitorState("saima", NPC, 6, win("saima", 5, { win: false })).revenge).toBe(false);
    // 比武夺魁记在 finalWin
    const W = { name: "格桑顿珠", npcId: "resident_gesangdunzhu", power: 8 };
    expect(competitorState("wubi", W, 6, { 5: { wubi: { reachedFinal: true, finalWin: true } } }).revenge).toBe(true);
    expect(competitorState("wubi", W, 6, { 5: { wubi: { reachedFinal: true, finalWin: false } } }).revenge).toBe(false);
  });

  it("带伤状态 −3，退赛必带伤；退赛者不进当届名次", () => {
    let seen = 0;
    for (let m = 1; m <= 300; m++) {
      for (const st of fieldStates("saima", m, {})) {
        if (st.withdrawn) {
          expect(st.injured).toBe(true);
          expect(editionResults("saima", m, {}).some((r) => r.npcId === st.npcId)).toBe(false);
          seen += 1;
        }
        // 起伏最多 +2、憋劲 +1（此处无账为 0）：带伤者状态不超过 底子 + 成长 + 2 − 3
        if (st.injured) expect(st.form).toBeLessThanOrEqual(Math.max(0, st.power + st.growth + 2 - 3));
      }
    }
    expect(seen).toBeGreaterThan(0);
  });

  it("NPC 得分夹 0~100", () => {
    expect(npcScore("saima", { npcId: "x", form: 50 }, 1)).toBe(100);
    expect(npcScore("saima", { npcId: "x", form: 0 }, 1)).toBeLessThan(20);
  });
});

describe("当届名次与积分", () => {
  it("无赛绩：只排 NPC，名次 1..n，积分 10/7/5/3/2/1 其后 0", () => {
    const rows = editionResults("saima", 3, {});
    expect(rows.map((r) => r.place)).toEqual(rows.map((_, i) => i + 1));
    expect(rows.map((r) => r.points)).toEqual(rows.map((_, i) => LEAGUE_POINTS[i] || 0));
    expect(rows.every((r) => r.key !== PLAYER_KEY)).toBe(true);
    for (let i = 1; i < rows.length; i++) expect(rows[i - 1].score).toBeGreaterThanOrEqual(rows[i].score);
  });

  it("玩家夺魁第 1、拿 10 分，NPC 依次后移", () => {
    const npcOnly = editionResults("saima", 3, {});
    const rows = editionResults("saima", 3, win("saima", 3));
    expect(rows[0]).toMatchObject({ key: PLAYER_KEY, place: 1, points: 10 });
    expect(rows.slice(1).map((r) => r.key)).toEqual(npcOnly.map((r) => r.key));
  });

  it("玩家未夺魁：按得分插位，至少第 2", () => {
    expect(playerPlace("saima", { score: 100, win: false }, [50, 40])).toBe(2);
    expect(playerPlace("saima", { score: 45, win: false }, [50, 40])).toBe(2);
    expect(playerPlace("saima", { score: 30, win: false }, [50, 40])).toBe(3);
    expect(playerPlace("saima", null, [50])).toBeNull();
  });

  it("比武：签上被玩家击败者排在玩家之后，击败玩家者排在玩家之前", () => {
    for (let m = 1; m <= 24; m++) {
      const npcs = editionResults("wubi", m, {}).map((r) => r.name);
      const [top, second] = npcs;
      // 半决负：八进四赢了榜首，半决输给第二名之后的人
      const loser = npcs[npcs.length - 1];
      const rec = { [m]: { wubi: { reachedFinal: false, rounds: [{ stage: "八进四", opponent: top, won: true }, { stage: "半决", opponent: loser, won: false }] } } };
      const rows = editionResults("wubi", m, rec);
      const idx = (name) => rows.findIndex((r) => r.name === name);
      expect(rows[idx("主角")].place).toBe(3);
      expect(idx(top)).toBeGreaterThan(idx("主角"));
      expect(idx(loser)).toBeLessThan(idx("主角"));
      expect(rows.map((r) => r.place)).toEqual(rows.map((_, i) => i + 1));
      expect(new Set(rows.map((r) => r.key)).size).toBe(rows.length);
      expect(second).toBeTruthy();
    }
  });

  it("比武名次：决赛胜 1、决赛负/未打 2、半决负 3、八进四负 5", () => {
    expect(playerPlace("wubi", { reachedFinal: true, finalWin: true }, [])).toBe(1);
    expect(playerPlace("wubi", { reachedFinal: true, finalWin: false }, [])).toBe(2);
    expect(playerPlace("wubi", { reachedFinal: true }, [])).toBe(2);
    expect(playerPlace("wubi", { reachedFinal: false, rounds: [{}, {}] }, [])).toBe(3);
    expect(playerPlace("wubi", { reachedFinal: false, rounds: [{}] }, [])).toBe(5);
  });
});

describe("季积分榜与年度总魁", () => {
  it("积分 = 各届各项积分之和；uptoMonth 截断；排序按分、夺魁数、key", () => {
    const records = { ...win("saima", 1), ...win("shejian", 2) };
    const table = seasonStandings(1, records, 2);
    const sum = (key) => [1, 2].reduce((a, m) => a + Object.keys(PAOMA_LEAGUE_FIELDS)
      .reduce((b, c) => b + (editionResults(c, m, records).find((r) => r.key === key)?.points || 0), 0), 0);
    for (const row of table) expect(row.points).toBe(sum(row.key));
    expect(table.find((r) => r.key === PLAYER_KEY)).toMatchObject({ points: 20, wins: 2 });
    for (let i = 1; i < table.length; i++) {
      const [a, b] = [table[i - 1], table[i]];
      expect(a.points > b.points || (a.points === b.points && (a.wins > b.wins || (a.wins === b.wins && a.key < b.key)))).toBe(true);
    }
    expect(seasonStandings(1, records, 0)).toEqual([]);
  });

  it("年度总魁：第 12 届赛完才产生，取季末积分榜首", () => {
    expect(annualChampion(1, {}, 11)).toBeNull();
    expect(annualChampion(1, {}, 12)).toEqual(seasonStandings(1, {}, 12)[0]);
    expect(annualChampion(1, {}, 30)).toEqual(seasonStandings(1, {}, 12)[0]);
  });

  it("旧档/坏账兜底：非对象账、数组、坏条目按空，不抛错", () => {
    for (const bad of [undefined, null, "胡写", [], { 1: "x" }, { 1: { saima: 5 } }, { 1: [] }]) {
      expect(() => seasonStandings(1, bad, 12)).not.toThrow();
      expect(seasonStandings(1, bad, 12)).toEqual(seasonStandings(1, {}, 12));
    }
    expect(playerEntry({ 1: { saima: "x" } }, 1, "saima")).toBeNull();
  });
});
