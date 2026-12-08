// PR #952 Review：跑马会子夜车轮战装配玩家单位时补传 varTree，厨艺功法战斗加成（COOK-12）不丢。
import { describe, expect, it, vi } from "vitest";

const seen = [];
vi.mock("../../domain/rules/combat/teamUnits.js", async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, buildPlayerUnit: (args) => { seen.push(args); return actual.buildPlayerUnit(args); } };
});
const { settleMidnightResolve } = await import("./paomaMidnight.js");

const NIGHT = 29 * 24 + 23;
const ATTACK = { id: "mv_tiequan", name: "铁拳", type: "攻击" };
const strongChar = {
  name: "测试侠", money: 200, hp: [3000, 3000], waigong: 400, neigong: 200,
  special: { 体魄: 10, 悟性: 10, 口才: 8, 魅力: 8, 根骨: 10, 身法: 10, 福缘: 10 }, moveset: [ATTACK],
};

describe("子夜车轮战带上 varTree", () => {
  it("打斗结算装配玩家单位时传入 state.varTree", () => {
    const varTree = { 世界: { 灶艺: { checks: {} } }, marker: "cook12" };
    const st = {
      time: NIGHT, room: { name: "后山平台", npcs: [] }, flags: [], questProgress: {}, inv: [], skills: [],
      varTree, companionState: {}, char: strongChar,
      paomaFestival: { authorityScore: 60, contests: {}, midnight: {}, midnightDraw: { 1: { eventId: "guan" } } },
    };
    seen.length = 0;
    settleMidnightResolve(st, { mode: "fight" });
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.at(-1).varTree).toBe(varTree);
  });
});
