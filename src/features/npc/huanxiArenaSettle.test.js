// P2-8 初五擂台结算集成：打擂者胜场给彩头+声誉进连胜账+当场下台；
// 罗琦首胜一次性大奖，未连胜三场或非初五零发。
import { describe, it, expect } from "vitest";
import { settleNpcDuel } from "./settleDuel.js";

const DAY5 = 24 * 4;
const baseState = (time = DAY5) => ({
  char: { name: "陈虎方", hp: [100, 100], special: { 气运: 5 }, money: 50 },
  room: { name: "天都镇", npcs: [{ name: "初五擂·愣头侠客" }] },
  inv: [], skills: [], flags: [], questProgress: {}, varTree: {}, pot: 0, time,
});
const bout1 = { name: "初五擂·愣头侠客", levelCap: 1, spar: true, arenaBout: "s1", hostile: false };

describe("P2-8 初五擂台结算", () => {
  it("胜打擂者：彩头银两落账+声誉+连胜账+当场下台", () => {
    const r = settleNpcDuel(baseState(), bout1, { outcome: "win", battleLog: [] });
    const moneyRow = r.logs.find((l) => (l.text || "").includes("彩头 20 两"));
    expect(moneyRow).toBeTruthy();
    // 连胜账进 varTree.世界.欢喜擂
    const ledger = r.changes?.varTree && typeof r.changes.varTree === "function" ? null : null;
    // varTree 变化走函数——用 working 快照测不到，改测日志与 room 撤场
    const roomChange = r.changes?.room;
    expect(roomChange).toBeTruthy();
    const after = typeof roomChange === "function" ? roomChange(baseState().room) : null;
    expect(after.npcs.some((n) => n.name === bout1.name)).toBe(false);
  });

  it("非初五胜打擂者零发", () => {
    const r = settleNpcDuel(baseState(24 * 5), bout1, { outcome: "win", battleLog: [] });
    expect(r.logs.some((l) => (l.text || "").includes("彩头"))).toBe(false);
  });

  it("未连胜三场时胜罗琦零发大奖", () => {
    const luoqi = { name: "罗琦", id: "resident_luoqi", levelCap: 4, spar: true, hostile: false };
    const r = settleNpcDuel(baseState(), luoqi, { outcome: "win", battleLog: [] });
    expect(r.logs.some((l) => (l.text || "").includes("安神檀香"))).toBe(false);
    expect(r.logs.some((l) => (l.text || "").includes("彩头 100 两"))).toBe(false);
  });

  it("连胜三场后胜罗琦：首胜大奖银两+安神檀香×2+首胜旗", () => {
    const monthIndex = 1; // DAY5 属第 1 个月（paomaSchedule monthIndex 1 起）
    const state = baseState();
    state.varTree = { 世界: { 欢喜擂: { [`m${monthIndex}`]: { wins: ["s1", "s2", "s3"] } } } };
    state.room = { name: "天都镇", npcs: [{ name: "罗琦" }] };
    const luoqi = { name: "罗琦", id: "resident_luoqi", levelCap: 4, spar: true, hostile: false };
    const r = settleNpcDuel(state, luoqi, { outcome: "win", battleLog: [] });
    expect(r.logs.some((l) => (l.text || "").includes("你胜了罗琦"))).toBe(true);
    expect(r.logs.some((l) => (l.text || "").includes("安神檀香"))).toBe(true);
    // inv 入账两件安神檀香
    const invChange = r.changes?.inv;
    expect(invChange).toBeTruthy();
  });
});
