// 具名状态账本（cond 码契约断层修复）行为级测试。
// 实证：路遇 cond 事实 {op:"APPLY_CONDITION", flag, durationTurns}（无 attr）
// 进 materializeFacts 后，角色身上必须有可追溯的痕迹——挂得上、看得见、会消退。
import { describe, expect, it } from "vitest";
import { materializeFacts } from "./materializeFacts.js";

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
