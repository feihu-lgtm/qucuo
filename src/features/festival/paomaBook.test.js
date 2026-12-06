// PAOMA-4b features：动态盘口下注（到场、互斥、上限、银两、零和账）与听墙角。
import { describe, expect, it } from "vitest";
import {
  placeBet, probeBet, judgeBet, liveOdds, readPaomaBook, knownIntel, settleIntel, probeIntel,
  probeEnterContest, settleWubiBracket,
} from "./logic.js";
import { contestFlag } from "../../domain/data/festival/festivalData.js";
import { oddsTable, bookWinner } from "../../domain/rules/festival/paomaBook.js";
import { fieldStates } from "../../domain/rules/festival/paomaLeague.js";
import { isProtectedMvuPath } from "../../domain/rules/state/applyWrite.js";

const at = (m, hour) => (m * 30 - 1) * 24 + hour;
const mk = (over = {}) => ({
  time: at(1, 13), flags: [], inv: [], questProgress: {}, varTree: {},
  char: { money: 100, hp: [100, 100], special: {} }, room: { name: "后山平台", npcs: [] }, innerRoomName: "跑马场", ...over,
});
const apply = (state, r) => {
  const next = { ...state };
  for (const [k, v] of Object.entries(r.changes || {})) next[k] = typeof v === "function" ? v(state[k]) : v;
  return next;
};
const ID = "shuaijiao";

describe("动态盘口下注", () => {
  const s = mk();
  const winner = bookWinner(ID, 1, {}).name;
  const loser = liveOdds(s, ID).find((o) => o.name !== winner).name;

  it("押中：按现算赔率赔付，银两与盘口账零和（玩家净额 + 庄家净额 = 0）", () => {
    const odds = liveOdds(s, ID).find((o) => o.name === winner).odds;
    const r = placeBet(s, ID, winner, 30);
    const next = apply(s, r);
    const payout = Math.floor(30 * odds);
    expect(next.char.money).toBe(100 - 30 + payout);
    const rec = readPaomaBook(next.varTree)[1].bets[ID];
    expect(rec).toEqual({ pick: winner, stake: 30, odds, payout, winner, house: 30 - payout });
    expect((next.char.money - 100) + rec.house).toBe(0);
    expect(r.facts).toContain("庄家抽水 10%");
  });

  it("押空：扣注金、庄家收注，账同样零和", () => {
    const next = apply(s, placeBet(s, ID, loser, 30));
    expect(next.char.money).toBe(70);
    expect(readPaomaBook(next.varTree)[1].bets[ID]).toMatchObject({ payout: 0, house: 30 });
  });

  it("预裁与落账同源：judgeBet 结果原样复用", () => {
    const j = judgeBet(s, ID, winner, 20);
    expect(apply(s, placeBet(s, ID, winner, 20, undefined, j)).char.money).toBe(100 - 20 + j.payout);
  });

  it("拒收：超额、银两不足、注额非法、同日重押；未知名字无动作", () => {
    expect(placeBet(s, ID, winner, 51).logs[0].text).toContain("五十两");
    expect(placeBet(mk({ char: { money: 10 } }), ID, winner, 30).logs[0].text).toContain("银子不够");
    expect(placeBet(s, ID, winner, 0).logs[0].text).toContain("注额无效");
    const done = apply(s, placeBet(s, ID, winner, 10));
    expect(placeBet(done, ID, winner, 10).logs[0].text).toContain("已下过");
    expect(placeBet(s, ID, "巴特尔", 10)).toEqual({ logs: [] });
  });

  it("须本人在跑马场", () => {
    expect(placeBet(mk({ innerRoomName: "集市外围" }), ID, winner, 10).logs[0].text).toContain("得本人到场");
    expect(placeBet(mk({ room: { name: "打箭炉", npcs: [] } }), "saima", "梅朵", 10).logs[0].text).toContain("得本人到场");
  });

  it("伤退者不收注", () => {
    const m = Array.from({ length: 400 }, (_, i) => i + 1).find((k) => fieldStates(ID, k, {}).some((st) => st.withdrawn));
    const out = fieldStates(ID, m, {}).find((st) => st.withdrawn);
    const r = placeBet(mk({ time: at(m, 13) }), ID, out.name, 10);
    expect(r.logs[0].text).toContain("伤退");
    expect(r.changes).toBeUndefined();
  });

  it("同项下注与参赛双向互斥（含比武）", () => {
    const entered = mk({ flags: [contestFlag(ID, "enter", 29)] });
    expect(probeBet(entered, ID, winner, 10).refuse).toContain("不得押注");
    const betted = apply(s, placeBet(s, ID, winner, 10));
    expect(probeEnterContest(betted, ID).refuse).toContain("不得再下场");
    const wubiBet = mk({ time: at(1, 18), flags: [contestFlag("wubi", "bet", 29)] });
    expect(settleWubiBracket(wubiBet).logs[0].text).toContain("不得再上擂");
    expect(probeBet(mk({ flags: [contestFlag("saima", "enter", 29)] }), ID, winner, 10).pass).toBe(true);
  });

  it("盘口账对叙事写入受保护；坏账按空", () => {
    expect(isProtectedMvuPath("世界.跑马盘口")).toBe(true);
    const bad = mk({ varTree: { 世界: { 跑马盘口: "胡写" } } });
    expect(readPaomaBook(bad.varTree)).toEqual({});
    expect(knownIntel(bad.varTree, 1, ID)).toEqual([]);
    expect(knownIntel({ 世界: { 跑马盘口: { 1: { intel: { [ID]: [1, null, "x"] } } } } }, 1, ID)).toEqual(["x"]);
    expect(placeBet(bad, ID, winner, 10).changes).toBeTruthy();
  });
});

describe("听墙角", () => {
  it("跑马场或跑马大客栈大堂可听；别处拒", () => {
    expect(probeIntel(mk(), ID).pass).toBe(true);
    expect(probeIntel(mk({ innerRoomName: "跑马大客栈大堂" }), ID).pass).toBe(true);
    expect(probeIntel(mk({ innerRoomName: "集市外围" }), ID).refuse).toContain("听墙角得在");
    expect(probeIntel(mk(), "saima").refuse).toContain("没开盘口");
    expect(probeIntel(mk({ time: at(1, 16) }), ID).refuse).toContain("散场");
    expect(probeIntel(mk({ time: at(1, 13) - 24 * 3 }), ID).pass).toBe(false);
  });

  it("每次耗一时辰、揭示一人真实状态；赔率按已知情报重算；揭完拒", () => {
    let s = mk();
    const truth = fieldStates(ID, 1, {}).filter((st) => !st.withdrawn);
    for (let i = 0; i < truth.length; i++) {
      const r = settleIntel(s, ID);
      const next = apply(s, r);
      expect(next.time).toBe(s.time + 1);
      const known = knownIntel(next.varTree, 1, ID);
      expect(known).toHaveLength(i + 1);
      const st = truth.find((t) => t.npcId === known[i]);
      expect(r.facts).toContain(st.injured ? "带着暗伤" : "身上无伤");
      expect(r.facts).toContain(`状态值 ${st.form}`);
      expect(liveOdds(next, ID)).toEqual(oddsTable(ID, 1, {}, known));
      s = { ...next, time: mk().time };
    }
    expect(settleIntel(s, ID).changes).toEqual({});
  });
});
