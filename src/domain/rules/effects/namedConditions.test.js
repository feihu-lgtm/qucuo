// 具名状态账本（cond 码契约断层修复）行为级测试。
// 实证：路遇 cond 事实 {op:"APPLY_CONDITION", flag, durationTurns}（无 attr）
// 进 materializeFacts 后，角色身上必须有可追溯的痕迹——挂得上、看得见、会消退。
import { describe, expect, it } from "vitest";
import { materializeFacts } from "./materializeFacts.js";
import { settleRoadEventChoice } from "../../../features/roadevent/settle.js";
import { rollRoadEvent } from "../livingWorld/roadEvents.js";
import { selectEffectiveStats } from "../../../features/stats/logic.js";
import { buildSnapshot } from "../../../infra/saves.js";

const condFact = { op: "APPLY_CONDITION", flag: "腰背酸痛", durationTurns: 3, negative: true };
const mkState = () => ({ char: { hp: [80, 100], special: { 体魄: 5 } }, inv: [], flags: [], time: 10, varTree: {} });

describe("具名状态账本", () => {
  it("cond 事实落账：char.conditions 留下具名条目与到期回合", () => {
    const result = materializeFacts(mkState(), [condFact]);
    const char = typeof result.changes.char === "function" ? result.changes.char(mkState().char) : result.changes.char;
    expect(char?.conditions?.some((c) => c.name === "腰背酸痛" && c.untilTurn === 13 && c.negative === true)).toBe(true);
  });

  it("同名重挂刷新到期回合，不叠加条数", () => {
    const state = { ...mkState(), char: { ...mkState().char, conditions: [{ name: "腰背酸痛", untilTurn: 11, negative: true }] } };
    const result = materializeFacts(state, [condFact]);
    const conds = result.changes.char.conditions.filter((c) => c.name === "腰背酸痛");
    expect(conds).toHaveLength(1);
    expect(conds[0].untilTurn).toBe(13);
  });

  it("正向状态（negative=false）同样落账", () => {
    const result = materializeFacts(mkState(), [{ op: "APPLY_CONDITION", flag: "气血通畅", durationTurns: 5, negative: false }]);
    expect(result.changes.char.conditions.some((c) => c.name === "气血通畅" && c.negative === false)).toBe(true);
  });

  it("到期的状态被 activeConditions 滤掉（消退）", async () => {
    const { activeConditions } = await import("../../../utils/buffSystem.js");
    const conds = [
      { name: "腰背酸痛", untilTurn: 13, negative: true },
      { name: "气血通畅", untilTurn: 20, negative: false },
    ];
    expect(activeConditions(conds, 14).map((c) => c.name)).toEqual(["气血通畅"]);
    expect(activeConditions(conds, 13).some((c) => c.name === "腰背酸痛")).toBe(true);
    expect(activeConditions(null, 1)).toEqual([]);
  });

  it("attr/val 老路径不受影响：仍走 buff flag", () => {
    const result = materializeFacts(mkState(), [{ op: "APPLY_CONDITION", attr: "体魄", val: -1, durationTurns: 30, negative: true }]);
    const flags = typeof result.changes.flags === "function" ? result.changes.flags([]) : result.changes.flags;
    expect(flags?.some((f) => typeof f === "string" && f.startsWith("buff_体魄"))).toBe(true);
    expect(result.changes.char?.conditions ?? []).toEqual([]);
  });
});

// ── 全链路行为测试（协调者 d/e 口径）──
const roadState = () => ({
  time: 100,
  char: { special: { 气运: 5, 根骨: 5, 悟性: 5, 体魄: 5, 魅力: 5, 智谋: 5, 身法: 5 }, silver: 100, hp: [100, 100], attrs: {} },
  varTree: { 世界: {} },
  flags: [], inv: [], kungfu: [], companionState: {}, room: { name: "打箭炉", npcs: [] },
  questProgress: {}, exp: {}, pot: {}, dao: {},
});

function rollA01() {
  for (let a = 0; a < 3000; a++) {
    const state = roadState();
    const roll = rollRoadEvent(state, "打箭炉", { rng: Math.random, luck: 5 });
    if (roll?.eventId === "A01") return { roll, state };
  }
  return null;
}

describe("cond 全链路（真实路遇结算入口）", () => {
  const found = rollA01();

  it("A01 背夫帮忙检定失败 → char.conditions 挂「腰背酸痛」→ 状态行可见 → 到期消退", () => {
    expect(found, "真实池扫得到 A01").toBeTruthy();
    // 检定失败：rng 拉满强制 lose（lose=hp:-8|cond:腰背酸痛:3）
    const settled = settleRoadEventChoice({ roll: found.roll, optionKey: "main", state: found.state, rng: () => 0.999, luck: 0 });
    expect(settled.outcome.success).toBe(false);
    // 走真实落账 changes：char.conditions 有腰背酸痛，untilTurn=100+3
    const char = typeof settled.changes.char === "function" ? settled.changes.char(found.state.char) : settled.changes.char;
    const cond = char?.conditions?.find((c) => c.name === "腰背酸痛");
    expect(cond, "cond 事实经真实结算链落账").toBeTruthy();
    expect(cond.untilTurn).toBe(103);
    expect(cond.negative).toBe(true);
    // 状态行（selectEffectiveStats 真实口径）：turn 100 可见且带剩余回合
    const visible = selectEffectiveStats({ char, flags: [], time: 100, inv: [], skills: [] });
    const row = visible.activeConditions.find((c) => c.name === "腰背酸痛");
    expect(row).toBeTruthy();
    expect(row.remaining).toBe(3);
    // 回合推过 untilTurn 后不可见
    const expired = selectEffectiveStats({ char, flags: [], time: 104, inv: [], skills: [] });
    expect(expired.activeConditions.some((c) => c.name === "腰背酸痛")).toBe(false);
  });

  it("char.conditions 走真实 buildSnapshot 白名单+JSON 序列化后仍在（随档实证）", () => {
    const char = { ...roadState().char, conditions: [{ name: "腰背酸痛", untilTurn: 103, negative: true }] };
    const snap = buildSnapshot({
      preset: { id: "p1", name: "测试" }, room: roadState().room, char,
      dao: {}, skills: [], inv: [], log: [], convo: [], exp: {}, pot: {},
      flags: [], mapData: {}, time: 100, narrator: {}, varTree: { 世界: {} },
    });
    const restored = JSON.parse(JSON.stringify(snap));
    expect(restored.char.conditions).toEqual([{ name: "腰背酸痛", untilTurn: 103, negative: true }]);
    // 读档还原后状态行照见
    const visible = selectEffectiveStats({ char: restored.char, flags: [], time: 100, inv: [], skills: [] });
    expect(visible.activeConditions.some((c) => c.name === "腰背酸痛")).toBe(true);
  });
});
