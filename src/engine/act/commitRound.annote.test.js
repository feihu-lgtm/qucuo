// 批语链同事务集成测试（夜色精修 P1-3 工单 2/3 条）：
// commitRound 尾部写 roundNotes——真实差值出条、键对齐回合前 time、
// 判官摘要只在 judgePipelineActive 透传时出现；无 roundNoteSrc 不写。
import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("../ports/embeddingService.js", () => ({
  embeddingReady: vi.fn(() => true),
  getEmbedding: vi.fn(async () => null),
  embeddingFingerprint: vi.fn(() => "fp"),
}));
vi.mock("../ports/noteMemory.js", () => ({
  writeNote: vi.fn(() => Promise.resolve()),
  reembedStaleNotes: vi.fn(async () => 0),
}));

import { commitRound } from "./commitRound.js";
import { resetAutosaveProgress } from "../../features/autosaveScheduler.js";

function makeDeps(state, overrides = {}) {
  const logs = [];
  const deps = new Proxy({
    ...state,
    p: {},
    apiCfg: {}, mapData: {}, rawFull: "叙事原文", narrativeText: "叙事原文",
    newConvo: [], convo: [], questProgress: {}, time: 25,
    pendDir: null, outerDepart: null, pickupJudgment: null, collectGranted: [],
    pickupExtractionFailed: false,
    roomCache: {},
    getGameState: () => ({ ...state }),
    appendDayMaterial: () => {},
    getGambleSession: () => null,
    mvuCommands: [], addLog: (rows) => logs.push(...rows),
    ...overrides,
  }, {
    get(target, key) {
      if (key in target) return target[key];
      if (typeof key !== "string" || !key.startsWith("set")) return undefined;
      if (key === "setLog") return () => {};
      const path = key[3].toLowerCase() + key.slice(4);
      return (value) => { state[path] = typeof value === "function" ? value(state[path]) : value; };
    },
  });
  return { deps, logs };
}

function baseState() {
  return {
    char: { name: "少侠", hp: [9, 40], money: 30, special: { 体魄: 5, 气运: 5 } },
    room: { name: "鱼定村", npcs: [], items: [] },
    inv: [], flags: [], varTree: { 角色: { 张三: { 好感度: 10 } }, 世界: {} }, gambleNegotiation: {},
    skills: [], pot: 20, exp: 0, time: 25,
  };
}

beforeEach(() => { resetAutosaveProgress(); });

describe("commitRound × roundNotes 同事务批语", () => {
  it("有 roundNoteSrc：回合后 roundNotes 按回合前 time 落键，好感差值真实出条", () => {
    const state = baseState();
    const src = {
      verdict: { causalTier: 1, facts: [], warrants: [], notes: [] },
      budget: null, intake: { actions: [] }, visibleNpcNames: ["张三"],
    };
    const { deps } = makeDeps(state, { roundNoteSrc: src });
    // 模拟落账：mvu 好感 +3（走正规 mvu 通道）
    deps.mvuCommands = [{ op: "add", path: "角色.张三.好感度", value: 3 }];
    commitRound(deps);
    expect(state.roundNotes).toBeDefined();
    const note = state.roundNotes[25];
    expect(note, "键是回合前 time=25").toBeDefined();
    const row = note.brief.find((n) => n.cls === "好感");
    expect(row).toMatchObject({ from: 10, to: 13 });
  });

  it("无 roundNoteSrc：roundNotes 完全不写（非判官管线回合零残留）", () => {
    const state = baseState();
    const { deps } = makeDeps(state);
    commitRound(deps);
    expect(state.roundNotes).toBeUndefined();
  });

  it("空输出回滚等价路径：事务快照含 roundNotes 键（ROLLBACK_KEYS 登记）", async () => {
    const { ROLLBACK_KEYS } = await import("../playTurn.js");
    expect(ROLLBACK_KEYS).toContain("roundNotes");
  });

  it("verdict 事实进批语且 witnesses 进知晓明细", () => {
    const state = baseState();
    const src = {
      verdict: { causalTier: 2, facts: [{ id: "f1", kind: "xfer", target: "张三", amount: 5, witnesses: ["李四"] }], warrants: [], notes: [] },
      budget: { tierCap: 2 }, intake: { actions: [{ kind: "gift", target: "张三" }] }, visibleNpcNames: ["张三"],
    };
    const { deps } = makeDeps(state, { roundNoteSrc: src });
    commitRound(deps);
    const note = state.roundNotes[25];
    expect(note.detail["定案"]).toMatchObject({ causalTier: 2 });
    expect(note.detail["授信"]).toMatchObject({ tierCap: 2 });
    expect(note.detail["听意"].actions[0].kind).toBe("gift");
    expect(note.detail["知晓"][0].witnesses).toEqual(["李四"]);
  });
});
