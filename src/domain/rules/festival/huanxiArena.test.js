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
    const tree = { 世界: { 欢喜擂: { [`m${m}`]: { wins: ["s1"] } } } };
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
