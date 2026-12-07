// G3 年度总魁：世界规则只记事实/待领（按季幂等），本人到鱼定土司府领——称号旗 + 侠名 +30/季，传世金鞍只发首次。
import { describe, expect, it } from "vitest";
import { paomaAnnualChampionRule } from "../../../features/festival/paomaAnnual.js";
import { probeAnnualClaim, settleAnnualClaim } from "./paomaAnnualClaim.js";
import {
  ANNUAL_SADDLE, ANNUAL_TITLE_FLAG, championFacts, dueChampionSeasons, pendingChampionClaims, readChampionLedger,
} from "../../../domain/rules/festival/paomaAnnual.js";
import { PAOMA_LEAGUE_FIELDS } from "../../../domain/data/festival/festivalData.js";
import { readRenownLedger } from "../../../domain/rules/life/renown.js";
import { CATALOG_INDEX } from "../../../domain/data/items/catalog.js";
import { getContent } from "../../../domain/rules/content/registry.js";

const at = (monthIndex, hour = 8) => ((monthIndex - 1) * 30 + 1) * 24 + hour; // 第 monthIndex 届周期第 2 天
const apply = (state, r) => {
  const next = { ...state };
  for (const [k, v] of Object.entries(r.changes || {})) next[k] = typeof v === "function" ? v(state[k]) : v;
  return next;
};
// 玩家包揽指定季 12 届全部项目魁首。
const sweep = (season) => {
  const book = {};
  for (let m = (season - 1) * 12 + 1; m <= season * 12; m++) {
    book[m] = Object.fromEntries(Object.keys(PAOMA_LEAGUE_FIELDS).map((id) => [id, id === "wubi" ? { reachedFinal: true, finalWin: true, rounds: [] } : { score: 99, win: true }]));
  }
  return book;
};
const base = (over = {}) => ({
  time: at(13), room: { name: "天都镇", npcs: [] }, flags: [], inv: [], char: { money: 0 }, varTree: {}, ...over,
});
const snap = (s) => JSON.stringify({ flags: s.flags, inv: s.inv, vt: s.varTree, time: s.time, money: s.char?.money });

describe("G3 世界规则：季满 12 届才记总魁事实", () => {
  it("未满 12 届零状态；第 13 届起记第 1 季", () => {
    expect(paomaAnnualChampionRule.run(base({ time: at(12, 23), varTree: { 世界: { 跑马赛绩: sweep(1) } } }))).toBeNull();
    expect(dueChampionSeasons({}, 12)).toEqual([]);
    expect(dueChampionSeasons({}, 13)).toEqual([1]);
    expect(dueChampionSeasons({}, 37)).toEqual([1, 2, 3]);
  });

  it("玩家夺魁：只记待领事实，不发称号/侠名/物品/银两", () => {
    const s = base({ varTree: { 世界: { 跑马赛绩: sweep(1) } } });
    const out = paomaAnnualChampionRule.run(s);
    expect(Object.keys(out.changes)).toEqual(["varTree"]);
    const next = apply(s, out);
    expect(readChampionLedger(next.varTree.世界.跑马赛绩)[1]).toMatchObject({ key: "player", player: true, claimed: false });
    expect(next.flags).toEqual([]);
    expect(next.inv).toEqual([]);
    expect(readRenownLedger(next.varTree).侠名).toBe(0);
    expect(out.logs[0].text).toContain("鱼定土司府");
  });

  it("重复结算不重记：已记过的季再跑零变化，写函数按最新账再验", () => {
    const s = base({ varTree: { 世界: { 跑马赛绩: sweep(1) } } });
    const out = paomaAnnualChampionRule.run(s);
    const once = apply(s, out);
    expect(paomaAnnualChampionRule.run(once)).toBeNull();
    expect(out.changes.varTree(once.varTree)).toBe(once.varTree);
  });

  it("NPC 夺魁（旧档无赛绩账）：只记事实，玩家零状态、无待领、不炸", () => {
    const s = base({ varTree: {} });
    const next = apply(s, paomaAnnualChampionRule.run(s));
    const e = readChampionLedger(next.varTree.世界.跑马赛绩)[1];
    expect(e.player).toBe(false);
    expect(e.claimed).toBeUndefined();
    expect(e.name).toBeTruthy();
    expect(pendingChampionClaims(next.varTree.世界.跑马赛绩)).toEqual([]);
    expect(next.flags).toEqual([]);
    expect(next.inv).toEqual([]);
    expect(paomaAnnualChampionRule.run({ time: at(13) })).not.toBeNull();
    expect(championFacts(null, 13)[1].player).toBe(false);
  });

  it("总魁键不污染届次赛绩：记账后联赛积分不变", () => {
    const book = sweep(1);
    const facts = championFacts(book, 13);
    expect(championFacts({ ...book, 总魁: {} }, 13)).toEqual(facts);
  });
});

describe("G3 本人到鱼定土司府领奖", () => {
  const settledLedger = (seasonsBook, month) => {
    const s = base({ time: at(month), varTree: { 世界: { 跑马赛绩: seasonsBook } } });
    return apply(s, paomaAnnualChampionRule.run(s));
  };

  it("不在土司府 / 无待领：拒且零状态", () => {
    const s = settledLedger(sweep(1), 13);
    expect(probeAnnualClaim(s).pass).toBe(false);
    expect(settleAnnualClaim(s).changes).toEqual({});
    const npc = settledLedger({}, 13);
    const atTusi = { ...npc, room: { name: "鱼定土司", npcs: [] } };
    expect(probeAnnualClaim(atTusi).pass).toBe(false);
    expect(settleAnnualClaim(atTusi).changes).toEqual({});
  });

  it("首次领：称号旗 + 侠名 +30 + 传世金鞍一副，耗 1 时辰，清待领；再领拒且零状态", () => {
    const s = { ...settledLedger(sweep(1), 13), room: { name: "鱼定土司", npcs: [] } };
    const r = settleAnnualClaim(s);
    const next = apply(s, r);
    expect(next.flags).toContain(ANNUAL_TITLE_FLAG);
    expect(readRenownLedger(next.varTree).侠名).toBe(30);
    expect(next.inv.filter((it) => it.name === ANNUAL_SADDLE)).toHaveLength(1);
    expect(next.time).toBe(s.time + 1);
    expect(readChampionLedger(next.varTree.世界.跑马赛绩)[1]).toMatchObject({ claimed: true, saddle: true });
    expect(r.facts).toContain("年度总魁");
    const again = settleAnnualClaim(next);
    expect(again.changes).toEqual({});
    expect(snap(apply(next, again))).toBe(snap(next));
    expect(r.changes.varTree(next.varTree)).toBe(next.varTree);
  });

  it("连庄第二季：只加侠名 +30，金鞍不复制，称号旗不重复", () => {
    const first = { ...settledLedger(sweep(1), 13), room: { name: "鱼定土司", npcs: [] } };
    const claimed = apply(first, settleAnnualClaim(first));
    const book = { ...claimed.varTree.世界.跑马赛绩, ...sweep(2) };
    const s2 = { ...claimed, time: at(25), varTree: { ...claimed.varTree, 世界: { ...claimed.varTree.世界, 跑马赛绩: book } } };
    const ruled = apply(s2, paomaAnnualChampionRule.run(s2));
    expect(pendingChampionClaims(ruled.varTree.世界.跑马赛绩)).toEqual([2]);
    const next = apply(ruled, settleAnnualClaim(ruled));
    expect(readRenownLedger(next.varTree).侠名).toBe(60);
    expect(next.inv.filter((it) => it.name === ANNUAL_SADDLE)).toHaveLength(1);
    expect(next.flags.filter((f) => f === ANNUAL_TITLE_FLAG)).toHaveLength(1);
  });

  it("包里已有金鞍（uniqueArtifact）：不再发第二副", () => {
    const s = { ...settledLedger(sweep(1), 13), room: { name: "鱼定土司", npcs: [] }, inv: [{ name: ANNUAL_SADDLE, id: "x" }] };
    const next = apply(s, settleAnnualClaim(s));
    expect(next.inv.filter((it) => it.name === ANNUAL_SADDLE)).toHaveLength(1);
    expect(readChampionLedger(next.varTree.世界.跑马赛绩)[1].saddle).toBeUndefined();
  });
});

describe("G3 传世金鞍名录锁", () => {
  it("在名录、红色、四锁齐全，不进集市货 PAOMA_GOODS", () => {
    expect(CATALOG_INDEX[ANNUAL_SADDLE]).toMatchObject({ quality: "红", uniqueArtifact: true, noShop: true, noGift: true, noRandomDrop: true });
    expect(getContent("itemGroup", "PAOMA_GOODS")).not.toContain(ANNUAL_SADDLE);
    expect(getContent("itemGroup", "PAOMA_PRIZES")).toEqual([ANNUAL_SADDLE]);
  });
});

describe("G3 世界规则注册锁", () => {
  it("useWorldRulesRunner 常驻注册 paomaAnnualChampionRule；paomaFairBeat 登记 annualClaim 探闸与落账", async () => {
    const { readFileSync } = await import("node:fs");
    const runner = readFileSync(new URL("../../../app/hooks/useWorldRulesRunner.js", import.meta.url), "utf8");
    expect(runner).toMatch(/foodNetworkRule,\s*\n\s*paomaAnnualChampionRule,/);
    const beat = readFileSync(new URL("../app/paomaFairBeat.js", import.meta.url), "utf8");
    expect(beat).toContain("annualClaim: probeAnnualClaim");
    expect(beat).toContain("annualClaim: settleAnnualClaim");
  });
});
