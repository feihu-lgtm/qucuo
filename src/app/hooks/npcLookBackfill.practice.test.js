import { describe, expect, it, vi } from "vitest";

// 端详练眼功命中的分支：此前对 gameStore.getState() 调 setChar，练功一命中就抛
// TypeError（e.setChar is not a function），看人只剩卡片、描写永远不出。
// 原测试里练功开关是关的，这条分支从没走到——这里把练功结果钉成必中。
const practiced = {
  changes: {
    char: { name: "我", martialDims: { 眼功: 1 } },
    skills: [{ name: "两仪剑法" }],
    varTree: (prev) => ({ ...(prev || {}), 世界: { 练功日志: ["端详"] } }),
  },
  logs: [{ t: "sys", text: "  眼功小有长进。" }],
};
vi.mock("../../domain/rules/combat/lifePractice.js", () => ({ practiceResult: vi.fn(() => practiced) }));

const { lookNpcInBackground } = await import("./npcLookBackfill.js");

describe("lookNpcInBackground · 端详练眼功", () => {
  it("练功命中时写回 char/skills/varTree，描写照常回填", async () => {
    let log = [];
    const deps = {
      addLog: vi.fn((rows) => { log = [...log, ...rows]; }),
      setTime: vi.fn(),
      setConvo: vi.fn(),
      setLog: vi.fn((fn) => { log = fn(log); }),
      noteAction: vi.fn(),
      getState: () => ({ room: { name: "鱼定村" } }),
      canAsk: () => true,
      ask: vi.fn(async () => "她鬓边斜挂半张面具，抬眼一笑。"),
      setChar: vi.fn(),
      setSkills: vi.fn(),
      updateVarTree: vi.fn(),
    };
    await lookNpcInBackground({ name: "苏唐", brief: "村口豆花摊的川西厨娘" }, [], deps);
    expect(deps.setChar).toHaveBeenCalledWith(practiced.changes.char);
    expect(deps.setSkills).toHaveBeenCalledWith(practiced.changes.skills);
    expect(deps.updateVarTree).toHaveBeenCalledWith(practiced.changes.varTree);
    expect(log.some((r) => r.text.includes("眼功小有长进"))).toBe(true);
    expect(deps.ask).toHaveBeenCalledTimes(1);
    expect(log.some((r) => r.text.includes("半张面具"))).toBe(true);
    expect(log.some((r) => r.lookPending)).toBe(false);
  });
});
