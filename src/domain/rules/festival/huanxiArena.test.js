import { describe, expect, it } from "vitest";
import {
  isArenaDay, arenaRoster, bossOpen, settleArenaBout, settleArenaBoss,
  buildArenaNote, arenaMonthIndex, ARENA_LADDER,
} from "./huanxiArena.js";
import { CATALOG_INDEX } from "../../data/items/catalog.js";

// 初五 = 30 天月的 dayInMonth 5：time 24*4 是第五天
const DAY5 = 24 * 4;
const DAY6 = 24 * 5;
const NEXT_MONTH_DAY5 = 24 * (4 + 30);

describe("huanxiArena 初五擂台", () => {
  it("isArenaDay 只在每月初五为真", () => {
    expect(isArenaDay(DAY5)).toBe(true);
    expect(isArenaDay(24 * 3)).toBe(false);
    expect(isArenaDay(DAY6)).toBe(false);
    expect(isArenaDay(NEXT_MONTH_DAY5)).toBe(true);
  });

  it("arenaRoster 初五注入三场对手，非初五为零，胜过的不再上台", () => {
    const roster = arenaRoster(DAY5, {});
    expect(roster.map((n) => n.arenaBout)).toEqual(["s1", "s2", "s3"]);
    expect(roster.every((n) => n.spar === true && n.hostile === false)).toBe(true);
    expect(arenaRoster(DAY6, {})).toEqual([]);
    // 已胜 s1：名册里不再有他
    const m = arenaMonthIndex(DAY5);
    const tree = { 世界: { 欢喜擂: { [`m${m}`]: { wins: ["s1"] } } } };
    expect(arenaRoster(DAY5, tree).map((n) => n.arenaBout)).toEqual(["s2", "s3"]);
  });

  it("bossOpen 三战全胜才放行", () => {
    const m = arenaMonthIndex(DAY5);
    const partial = { 世界: { 欢喜擂: { [`m${m}`]: { wins: ["s1", "s2"] } } } };
    const full = { 世界: { 欢喜擂: { [`m${m}`]: { wins: ["s1", "s2", "s3"] } } } };
    expect(bossOpen(DAY5, partial)).toBe(false);
    expect(bossOpen(DAY5, full)).toBe(true);
    expect(bossOpen(DAY5, {})).toBe(false);
  });

  it("settleArenaBout 胜场给彩头+声誉并进连胜账，重复胜零发", () => {
    const npc = arenaRoster(DAY5, {})[0];
    const r = settleArenaBout(DAY5, {}, npc, { outcome: "win" });
    expect(r.repGain).toBe(2);
    expect(r.money).toBe(20);
    expect(r.ledgerPatch.wins).toEqual(["s1"]);
    // 非初五零发
    expect(settleArenaBout(DAY6, {}, npc, { outcome: "win" })).toBeNull();
    // 输零发
    expect(settleArenaBout(DAY5, {}, npc, { outcome: "lose" })).toBeNull();
    // 已胜过的重复战零发不重复记
    const m = arenaMonthIndex(DAY5);
    const tree = { 世界: { 欢喜擂: { [`m${m}`]: { wins: ["s1"], paid: ["s1"] } } } };
    const dup = settleArenaBout(DAY5, tree, npc, { outcome: "win" });
    expect(dup.repeat).toBe(true);
    expect(dup.repGain).toBe(0);
    expect(dup.money).toBe(0);
  });

  it("settleArenaBoss 首胜一次性大奖，之后再赢只给声誉", () => {
    const m = arenaMonthIndex(DAY5);
    const tree = { 世界: { 欢喜擂: { [`m${m}`]: { wins: ["s1", "s2", "s3"] } } } };
    const luoqi = { name: "罗琦", id: "resident_luoqi" };
    const first = settleArenaBoss(DAY5, tree, [], luoqi, { outcome: "win" });
    expect(first.first).toBe(true);
    expect(first.repGain).toBe(10);
    expect(first.money).toBe(100);
    expect(first.items).toHaveLength(2);
    // 奖品命中 CATALOG_INDEX 真实条目（裁定 A：小件不放贵重孤品）
    expect(first.items.every((it) => CATALOG_INDEX[it.name] && it.name === "安神檀香")).toBe(true);
    expect(first.firstFlag).toBe("huanxi_arena_boss_first");
    // 带旗再赢：只给声誉
    const again = settleArenaBoss(DAY5, tree, ["huanxi_arena_boss_first"], luoqi, { outcome: "win" });
    expect(again.first).toBe(false);
    expect(again.repGain).toBe(5);
    expect(again.money).toBe(0);
    expect(again.items).toHaveLength(0);
    // 未全胜三场的挑战零发
    expect(settleArenaBoss(DAY5, {}, [], luoqi, { outcome: "win" })).toBeNull();
    // 非初五零发
    expect(settleArenaBoss(DAY6, tree, [], luoqi, { outcome: "win" })).toBeNull();
    // 非罗琦不误判
    expect(settleArenaBoss(DAY5, tree, [], { name: "梵衍那" }, { outcome: "win" })).toBeNull();
  });

  it("buildArenaNote 只作 facts 提示词，非初五零注入", () => {
    const note = buildArenaNote(DAY5);
    expect(note).toContain("初五");
    expect(note).toContain("罗琦");
    expect(buildArenaNote(DAY6)).toBe("");
    // 不替玩家写参赛过程的铁律自述在提示词里
    expect(note).toContain("不要替玩家写参赛过程");
  });

  it("擂台对手三档 levelCap 递增合理且不超罗琦", () => {
    expect(ARENA_LADDER.map((o) => o.levelCap)).toEqual([1, 2, 2]);
    expect(Math.max(...ARENA_LADDER.map((o) => o.levelCap))).toBeLessThan(4);
  });
});

describe("P2-8 Review 修：boss 月结一次 + 落败断连胜", () => {
  const m = arenaMonthIndex(DAY5);
  const fullTree = { 世界: { 欢喜擂: { [`m${m}`]: { wins: ["s1", "s2", "s3"] } } } };
  const luoqi = { name: "罗琦", id: "resident_luoqi" };

  it("当月已赢过罗琦再挑战零发（每月只结一次账）", async () => {
    const tree = { 世界: { 欢喜擂: { [`m${m}`]: { wins: ["s1", "s2", "s3"], bossWon: true } } } };
    expect(settleArenaBoss(DAY5, tree, [], luoqi, { outcome: "win" })).toBeNull();
    // 次月新账：bossWon 不带过去，可再赢（只给声誉+5，因首胜旗在）
    const nextMonth = 24 * (4 + 30);
    const tree2 = { 世界: { 欢喜擂: { [`m${arenaMonthIndex(nextMonth)}`]: { wins: ["s1", "s2", "s3"] } } } };
    const r = settleArenaBoss(nextMonth, tree2, ["huanxi_arena_boss_first"], luoqi, { outcome: "win" });
    expect(r.repGain).toBe(5);
    expect(r.money).toBe(0);
  });

  it("arenaLossPatch 落败清零当月连胜，未开赛零操作", async () => {
    const { arenaLossPatch } = await import("./huanxiArena.js");
    const npc = { arenaBout: "s2" };
    const r = arenaLossPatch(DAY5, fullTree, npc);
    expect(r.wins).toEqual([]);
    expect(r.key).toBe(`m${m}`);
    // 无胜场零操作；非初五零操作；非擂台 NPC 零操作
    expect(arenaLossPatch(DAY5, {}, npc)).toBeNull();
    expect(arenaLossPatch(DAY6, fullTree, npc)).toBeNull();
    expect(arenaLossPatch(DAY5, fullTree, { name: "路人" })).toBeNull();
  });
});

describe("P2-8 Review 四轮修：连胜账与已付账分离（防重复刷彩头）", () => {
  it("胜→负→再胜同一对手：彩头零重付但连胜照计", async () => {
    const { arenaLossPatch } = await import("./huanxiArena.js");
    const m = arenaMonthIndex(DAY5);
    const npc1 = { name: "初五擂·愣头侠客", arenaBout: "s1" };
    // 胜 s1：付 20 两
    const w1 = settleArenaBout(DAY5, {}, npc1, { outcome: "win" });
    expect(w1.money).toBe(20);
    // 负 s2：连胜清零但 paid 账留
    const tree1 = { 世界: { 欢喜擂: { [`m${m}`]: { wins: w1.ledgerPatch.wins, paid: w1.ledgerPatch.paid } } } };
    const loss = arenaLossPatch(DAY5, tree1, { arenaBout: "s2" });
    expect(loss.wins).toEqual([]);
    expect(loss.paid).toEqual(["s1"]);
    // 再胜 s1：零彩头（当月已结）但连胜账 +1
    const tree2 = { 世界: { 欢喜擂: { [`m${m}`]: { wins: loss.wins, paid: loss.paid } } } };
    const w2 = settleArenaBout(DAY5, tree2, npc1, { outcome: "win" });
    expect(w2.repeat).toBe(true);
    expect(w2.money).toBe(0);
    expect(w2.repGain).toBe(0);
    expect(w2.ledgerPatch.wins).toEqual(["s1"]);
    expect(w2.ledgerPatch.paid).toEqual(["s1"]);
  });
});
