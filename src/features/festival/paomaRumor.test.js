// PAOMA-4d 放假风声（features）：到场/开场前/耗时/真实参赛者；只改公开赔率不改赛果；真情报优先；已结注账平。
import { describe, expect, it } from "vitest";
import { settleRumor, probeRumor, rumorFlag, settleBank } from "./paomaScheme.js";
import { placeBet, liveOdds, readPaomaBook, readPaomaRecords, rumorsOf, settleIntel, knownIntel } from "./logic.js";
import { FESTIVAL_CONTESTS } from "../../domain/data/festival/festivalData.js";
import { hasContestStarted } from "../../domain/rules/festival/rules.js";
import {
  oddsTable, bookWinner, rumorCaught, bankFloor, RUMOR_CAUGHT_FAVOR, RUMOR_CAUGHT_RENOWN,
} from "../../domain/rules/festival/paomaBook.js";
import { editionResults, PLAYER_KEY } from "../../domain/rules/festival/paomaLeague.js";
import { readRenownLedger } from "../../domain/rules/life/renown.js";
import { isProtectedMvuPath } from "../../domain/rules/state/applyWrite.js";

const S = "shuaijiao";
const OPEN = Array.from({ length: 24 }, (_, h) => h).find((h) => hasContestStarted(FESTIVAL_CONTESTS[S], h));
const at = (m, hour) => (m * 30 - 1) * 24 + hour;
const mk = (over = {}) => ({
  time: at(1, 7), flags: [], inv: [], questProgress: {},
  varTree: { 角色: {}, 世界: { 人生: { 名号: { 侠名: 200, 商名: 0, 厨名: 0 } } } },
  char: { money: 100, hp: [100, 100], special: {} }, room: { name: "后山平台", npcs: [] }, innerRoomName: "跑马大客栈大堂", ...over,
});
const apply = (state, r) => {
  const next = { ...state };
  for (const [k, v] of Object.entries(r.changes || {})) next[k] = typeof v === "function" ? v(state[k]) : v;
  return next;
};
const months = Array.from({ length: 200 }, (_, i) => i + 1);
// 挑一届：目标为该项本届到场者中的头一位，识破与否如所求。
const pickCase = (caught) => {
  for (const m of months) {
    const row = oddsTable(S, m, {})[0];
    if (rumorCaught(S, row.npcId, m, {}) === caught) return { m, id: row.npcId, name: row.name };
  }
  return null;
};
const top = (records, m) => editionResults(S, m, records).find((r) => r.key !== PLAYER_KEY).name;

describe("放假风声·得手", () => {
  const { m, id } = pickCase(false);
  const s = mk({ time: at(m, 7) });
  const r = settleRumor(s, S, id);
  const next = apply(s, r);

  it("耗 1 时辰、置旗、写盘口 rumors；目标公开赔率上升，余者不升", () => {
    expect(next.time).toBe(s.time + 1);
    expect(next.flags).toEqual([rumorFlag(S, id, m)]);
    expect(rumorsOf(next.varTree, m, S)).toEqual([id]);
    const before = liveOdds(s, S);
    const after = liveOdds(next, S);
    expect(after.find((o) => o.npcId === id).odds).toBeGreaterThan(before.find((o) => o.npcId === id).odds);
    for (const o of after.filter((x) => x.npcId !== id)) expect(o.odds).toBeLessThanOrEqual(before.find((b) => b.npcId === o.npcId).odds);
    expect(next.char).toEqual(s.char);
    expect(isProtectedMvuPath(`世界.跑马盘口.${m}.rumors.${S}`)).toBe(true);
  });

  it("赛果零影响：赛绩账不动，bookWinner/联赛头名与放风声前一致", () => {
    expect(readPaomaRecords(next.varTree)).toEqual(readPaomaRecords(s.varTree));
    expect(bookWinner(S, m, readPaomaRecords(next.varTree))).toEqual(bookWinner(S, m, {}));
    expect(top(readPaomaRecords(next.varTree), m)).toBe(top({}, m));
  });

  it("已结注按当时（风声后）公开赔率结，赛果仍取 bookWinner，玩家净额 + 庄家净额 = 0", () => {
    const open = { ...next, time: at(m, OPEN), innerRoomName: "跑马场" };
    const pick = liveOdds(open, S).find((o) => o.npcId === id);
    expect(pick.odds).not.toBe(oddsTable(S, m, {}).find((o) => o.npcId === id).odds);
    const betted = apply(open, placeBet(open, S, pick.name, 20));
    const rec = readPaomaBook(betted.varTree)[m].bets[S];
    expect(rec.odds).toBe(pick.odds);
    expect(rec.winner).toBe(bookWinner(S, m, {}).name);
    expect(rec.winner).toBe(top(readPaomaRecords(betted.varTree), m));
    expect(betted.char.money - open.char.money + rec.house).toBe(0);
    expect(rec.payout).toBe(rec.winner === pick.name ? Math.floor((20 * Math.round(pick.odds * 100)) / 100) : 0);
  });

  it("坐庄同理：看客按风声后赔率下注，庄账零和，赛果仍取 bookWinner", () => {
    const open = { ...next, time: at(m, OPEN), innerRoomName: "跑马场", char: { ...next.char, money: 1000 } };
    open.varTree = { ...open.varTree, 世界: { ...open.varTree.世界, 人生: { 名号: { 商名: bankFloor() } } } };
    const banked = apply(open, settleBank(open, S));
    const rec = readPaomaBook(banked.varTree)[m].banks[S];
    expect(rec.house).toBe(rec.takings - rec.paid);
    expect(banked.char.money - open.char.money).toBe(rec.house);
    expect(rec.winner).toBe(bookWinner(S, m, {}).name);
  });

  it("同届同项同人只许一次", () => {
    const again = settleRumor({ ...next, time: at(m, 9) }, S, id);
    expect(again.changes).toEqual({});
    expect(again.logs[0].text).toContain("已经放过");
  });
});

describe("放假风声·真情报压过假风声", () => {
  const { m, id } = pickCase(false);

  it("先放风声、后听墙角揭示同一人：公开状态回到真实，赔率与无风声时一致", () => {
    let st = apply(mk({ time: at(m, 7) }), settleRumor(mk({ time: at(m, 7) }), S, id));
    for (let i = 0; i < 10 && !knownIntel(st.varTree, m, S).includes(id); i++) st = apply(st, settleIntel(st, S));
    const known = knownIntel(st.varTree, m, S);
    expect(known).toContain(id);
    expect(liveOdds(st, S)).toEqual(oddsTable(S, m, {}, known, [id]));
    expect(liveOdds(st, S).find((o) => o.npcId === id).odds).toBe(oddsTable(S, m, {}, known, []).find((o) => o.npcId === id).odds);
  });

  it("已被听墙角揭示者：风声被拒，零状态", () => {
    let st = mk({ time: at(m, 7) });
    for (let i = 0; i < 10 && !knownIntel(st.varTree, m, S).includes(id); i++) st = apply(st, settleIntel(st, S));
    st = { ...st, time: at(m, 7) };
    const r = settleRumor(st, S, id);
    expect(r.changes).toEqual({});
    expect(r.logs[0].text).toContain("打听实了");
  });
});

describe("放假风声·被识破", () => {
  it("识破：耗时置旗，好感与侠名落现有通道，赔率不动", () => {
    const { m, id, name } = pickCase(true);
    const s = mk({ time: at(m, 7) });
    s.varTree = { ...s.varTree, 角色: { [name]: { 好感度: 50 } } };
    const next = apply(s, settleRumor(s, S, id));
    expect(next.time).toBe(s.time + 1);
    expect(next.flags).toEqual([rumorFlag(S, id, m)]);
    expect(rumorsOf(next.varTree, m, S)).toEqual([]);
    expect(liveOdds(next, S)).toEqual(liveOdds(s, S));
    expect(next.varTree.角色[name].好感度).toBe(50 + RUMOR_CAUGHT_FAVOR);
    expect(readRenownLedger(next.varTree).侠名).toBe(200 + RUMOR_CAUGHT_RENOWN);
    expect(settleRumor({ ...next, time: at(m, 9) }, S, id).changes).toEqual({});
  });
});

describe("放假风声·拒收零状态", () => {
  const { m, id } = pickCase(false);
  const cases = [
    ["非盘口项", mk({ time: at(m, 7) }), "saima", id, "不开盘口"],
    ["非节期", mk({ time: at(m, 7) - 24 * 10 }), S, id, ""],
    ["不在场", mk({ time: at(m, 7), innerRoomName: "客栈后院大马厩" }), S, id, "跑马场"],
    ["已开场", mk({ time: at(m, OPEN) }), S, id, "已经开场"],
    ["散场后", mk({ time: at(m, 20) }), S, id, "已经开场"],
    ["场上无此人", mk({ time: at(m, 7) }), S, "resident_nobody", "没有这个人"],
  ];
  for (const [label, st, contestId, npcId, hint] of cases) {
    it(label, () => {
      const r = settleRumor(st, contestId, npcId);
      expect(r.changes).toEqual({});
      expect(probeRumor(st, contestId, npcId).pass).toBe(false);
      if (hint) expect(r.logs[0].text).toContain(hint);
    });
  }
});
