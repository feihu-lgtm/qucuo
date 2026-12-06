// PAOMA-4c features：下料（到场/真毒药扣 1 件/被抓落好感与侠名/写骑手坐骑）与坐庄（商名门槛/互斥/零和/赔付上限）。
import { describe, expect, it } from "vitest";
import { settleDope, probeDope, settleBank, probeBank, dopeFlag } from "./paomaScheme.js";
import { placeBet, probeEnterContest, liveOdds, readPaomaBook, readPaomaRecords } from "./logic.js";
import { contestFlag } from "../../domain/data/festival/festivalData.js";
import { dopeCaught, bankFloor, bookWinner, DOPE_CAUGHT_FAVOR, DOPE_CAUGHT_RENOWN } from "../../domain/rules/festival/paomaBook.js";
import { riderHorseOf, fieldStates, editionResults, RIDER_HORSE_KEY, PLAYER_KEY } from "../../domain/rules/festival/paomaLeague.js";
import { readRenownLedger } from "../../domain/rules/life/renown.js";
import { isProtectedMvuPath } from "../../domain/rules/state/applyWrite.js";

const at = (m, hour) => (m * 30 - 1) * 24 + hour;
const POISON = { name: "见血封喉毒粉" };
const ID = "resident_aluozhaxi";
const NAME = "阿洛扎西";
const mk = (over = {}) => ({
  time: at(1, 5), flags: [], inv: [POISON, { name: "黑豆健蹄料" }, POISON], questProgress: {},
  varTree: { 角色: { [NAME]: { 好感度: 50 } }, 世界: { 人生: { 名号: { 侠名: 200, 商名: 0, 厨名: 0 } } } },
  char: { money: 100, hp: [100, 100], special: {} }, room: { name: "后山平台", npcs: [] }, innerRoomName: "客栈后院大马厩", ...over,
});
const apply = (state, r) => {
  const next = { ...state };
  for (const [k, v] of Object.entries(r.changes || {})) next[k] = typeof v === "function" ? v(state[k]) : v;
  return next;
};
const monthWhere = (pred) => Array.from({ length: 200 }, (_, i) => i + 1).find(pred);
const okMonth = (caught) => monthWhere((m) => !fieldStates("saima", m, {}).find((s) => s.npcId === ID).withdrawn && dopeCaught(ID, m, {}) === caught);

describe("下料", () => {
  it("得手：扣 1 件毒药、耗 1 时辰，写该骑手坐骑本届状态，拾彩赔率随之上升", () => {
    const m = okMonth(false);
    const s = mk({ time: at(m, 5) });
    const next = apply(s, settleDope(s, ID, POISON.name));
    expect(next.inv.filter((it) => it.name === POISON.name)).toHaveLength(1);
    expect(next.inv).toHaveLength(2);
    expect(next.time).toBe(s.time + 1);
    expect(next.flags).toEqual([dopeFlag(ID, m)]);
    const horse = riderHorseOf(readPaomaRecords(next.varTree), m, ID);
    expect(horse).toMatchObject({ 伤病: 2, 心情: 40, doped: true, owner: { npcId: ID, name: NAME } });
    expect(readPaomaRecords(next.varTree)[m][RIDER_HORSE_KEY][ID].owner.npcId).toBe(ID);
    const after = { ...next, time: at(m, 9) };
    const before = { ...s, time: at(m, 9) };
    expect(liveOdds(after, "shicai").find((o) => o.npcId === ID).odds).toBeGreaterThan(liveOdds(before, "shicai").find((o) => o.npcId === ID).odds);
    expect(next.varTree.角色[NAME].好感度).toBe(50);
    expect(isProtectedMvuPath(`世界.跑马赛绩.${m}.${RIDER_HORSE_KEY}.${ID}.伤病`)).toBe(true);
  });

  it("被抓：毒药照扣，马无恙，骑手好感与侠名经现有通道扣减", () => {
    const m = okMonth(true);
    const s = mk({ time: at(m, 5) });
    const next = apply(s, settleDope(s, ID, POISON.name));
    expect(next.inv).toHaveLength(2);
    expect(riderHorseOf(readPaomaRecords(next.varTree), m, ID).伤病).toBe(0);
    expect(next.varTree.角色[NAME].好感度).toBe(50 + DOPE_CAUGHT_FAVOR);
    expect(readRenownLedger(next.varTree).侠名).toBe(200 + DOPE_CAUGHT_RENOWN);
    expect(next.flags).toEqual([dopeFlag(ID, m)]);
  });

  it("拒绝：不在马厩、非毒药、包里没有、非真实骑手、马上赛事散场、同届重下、伤退骑手——零状态", () => {
    const s = mk();
    const cases = [
      [mk({ innerRoomName: "跑马场" }), ID, POISON.name, "得本人摸过去"],
      [mk({ room: { name: "打箭炉", npcs: [] } }), ID, POISON.name, "得本人摸过去"],
      [s, ID, "黑豆健蹄料", "不是能下进马槽的毒药"],
      [s, ID, "淬毒判官铁笔", "不是能下进马槽的毒药"],
      [mk({ inv: [] }), ID, POISON.name, "包里没有"],
      [s, "resident_nobody", POISON.name, "没有这位骑手"],
      [mk({ time: at(1, 6) }), ID, POISON.name, "已经开场"],
      [mk({ time: at(1, 9) }), ID, POISON.name, "已经开场"],
      [mk({ time: at(1, 13) }), ID, POISON.name, "已经开场"],
      [mk({ flags: [dopeFlag(ID, 1)] }), ID, POISON.name, "动过手"],
    ];
    for (const [st, id, item, text] of cases) {
      const r = settleDope(st, id, item);
      expect(r.changes).toEqual({});
      expect(r.logs[0].text).toContain(text);
    }
    const wm = monthWhere((m) => fieldStates("saima", m, {}).find((x) => x.npcId === ID).withdrawn);
    expect(probeDope(mk({ time: at(wm, 5) }), ID, POISON.name).refuse).toContain("伤退");
  });
});

const bankState = (over = {}) => ({
  ...mk({ time: at(1, 13), innerRoomName: "跑马场", inv: [] }),
  varTree: { 世界: { 人生: { 名号: { 商名: bankFloor() } } } }, ...over,
});
const C = "shuaijiao";

describe("坐庄", () => {
  it("商名门槛：差一分拒、到档放行", () => {
    const low = bankState({ varTree: { 世界: { 人生: { 名号: { 商名: bankFloor() - 1 } } } } });
    expect(settleBank(low, C).logs[0].text).toContain("一方名手");
    expect(settleBank(bankState({ varTree: {} }), C).changes).toEqual({});
    expect(probeBank(bankState(), C).pass).toBe(true);
  });

  it("结算：银两按庄家净额落账，账本零和，赛果与下注同源", () => {
    const s = bankState({ char: { money: 1000, special: {} } });
    const next = apply(s, settleBank(s, C));
    const rec = readPaomaBook(next.varTree)[1].banks[C];
    expect(rec.winner).toBe(bookWinner(C, 1, {}).name);
    expect(rec.house).toBe(rec.takings - rec.paid);
    expect(next.char.money - 1000).toBe(rec.house);
    expect(next.flags).toEqual([contestFlag(C, "bank", 29)]);
    expect(settleBank(next, C).logs[0].text).toContain("坐过了");
  });

  it("赔付不足：盘口按身上银两收小，结算后银两不为负；一文不名且最坏要倒贴则按 0 收盘或拒开", () => {
    for (let m = 1; m <= 24; m++) {
      for (const money of [0, 5, 30]) {
        const s = bankState({ time: at(m, 13), char: { money, special: {} } });
        const p = probeBank(s, C);
        if (!p.pass) { expect(p.refuse).toContain("撑不起"); continue; }
        const next = apply(s, settleBank(s, C));
        expect(next.char.money).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("同项互斥两向：坐庄后不得下注/下场；下注或下场后不得坐庄", () => {
    const s = bankState({ char: { money: 1000, special: {} } });
    const banked = apply(s, settleBank(s, C));
    const pick = liveOdds(banked, C)[0].name;
    expect(placeBet(banked, C, pick, 10).logs[0].text).toContain("坐庄");
    expect(probeEnterContest(banked, C).refuse).toContain("坐了");
    const bet = apply(s, placeBet(s, C, pick, 10));
    expect(probeBank(bet, C).refuse).toContain("押了");
    expect(probeBank({ ...s, flags: [contestFlag(C, "enter", 29)] }, C).refuse).toContain("下场比过");
  });

  it("拒绝：不在跑马场、非盘口项、未开场", () => {
    expect(probeBank(bankState({ innerRoomName: "集市外围" }), C).refuse).toContain("得本人到场");
    expect(probeBank(bankState(), "saima").refuse).toContain("不开盘口");
    expect(probeBank(bankState({ time: at(1, 7) }), C).refuse).toContain("未开场");
  });
});

// Review 错账：开场后下料会改写已结的注/庄账与联赛头名——下料只许在马赛开场前。
describe("下料不改已结账", () => {
  const S = "shicai";
  const top = (records, m) => editionResults(S, m, records).find((r) => r.key !== PLAYER_KEY).name;
  const atStable = (st) => ({ ...st, innerRoomName: "客栈后院大马厩" });

  it("跑马开场/散场后下料被拒，对跑马与拾彩零影响", () => {
    const m = okMonth(false);
    for (const h of [6, 8, 11, 12, 20]) {
      const st = mk({ time: at(m, h) });
      expect(settleDope(st, ID, POISON.name).changes).toEqual({});
    }
    expect(fieldStates("saima", m, {})).toEqual(fieldStates("saima", m, readPaomaRecords(mk().varTree)));
  });

  it("下注→下料：下料被拒，已结注 winner = bookWinner = 联赛最终头名", () => {
    const m = okMonth(false);
    const s = mk({ time: at(m, 9), innerRoomName: "跑马场", inv: [POISON] });
    const betted = apply(s, placeBet(s, S, liveOdds(s, S)[0].name, 10));
    const rec = readPaomaBook(betted.varTree)[m].bets[S];
    expect(settleDope(atStable(betted), ID, POISON.name).changes).toEqual({});
    const records = readPaomaRecords(betted.varTree);
    expect(bookWinner(S, m, records).name).toBe(rec.winner);
    expect(top(records, m)).toBe(rec.winner);
  });

  it("开场前下料→下注：注按下料后的马况结，与最终头名一致", () => {
    const m = okMonth(false);
    const s = mk({ time: at(m, 5) });
    const doped = apply(s, settleDope(s, ID, POISON.name));
    const open = { ...doped, time: at(m, 9), innerRoomName: "跑马场" };
    const betted = apply(open, placeBet(open, S, liveOdds(open, S)[0].name, 10));
    const rec = readPaomaBook(betted.varTree)[m].bets[S];
    const records = readPaomaRecords(betted.varTree);
    expect(rec.winner).toBe(bookWinner(S, m, records).name);
    expect(top(records, m)).toBe(rec.winner);
  });

  it("坐庄→下料：下料被拒，庄账 winner = bookWinner = 联赛最终头名", () => {
    const m = okMonth(false);
    const s = { ...mk({ time: at(m, 9), innerRoomName: "跑马场", inv: [POISON] }), varTree: { 世界: { 人生: { 名号: { 商名: bankFloor() } } } }, char: { money: 1000, special: {} } };
    const banked = apply(s, settleBank(s, S));
    const rec = readPaomaBook(banked.varTree)[m].banks[S];
    expect(settleDope(atStable(banked), ID, POISON.name).changes).toEqual({});
    const records = readPaomaRecords(banked.varTree);
    expect(bookWinner(S, m, records).name).toBe(rec.winner);
    expect(top(records, m)).toBe(rec.winner);
  });
});
