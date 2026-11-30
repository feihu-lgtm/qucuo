// 叙事未落地不推进不发奖（用户实证：点 ❢ 天机暂阻时任务已推进、剧情文字永久丢失）。
// 走真实 useQuestPanel 工厂+mock act——act 返 {ok:false} 时不得置旗发奖。
import { describe, expect, it, vi, beforeEach } from "vitest";
import { gameStore } from "../../store/gameStore.js";

vi.mock("react", async (importOriginal) => ({
  ...await importOriginal(),
  useCallback: (fn) => fn,
  useMemo: (fn) => fn(),
  useState: (value) => [value, vi.fn()],
  useRef: (current) => ({ current }),
  useEffect: vi.fn(),
}));

const { execQuestTrigger } = await import("./useQuestPanel.js");

const QUEST = {
  id: "q_narr_test", title: "凤隐于青", giver: "柳青鸢",
  stages: [{
    id: "s1", description: "交付戏", completionFlag: "q_narr_f1",
    deliver: { item: "镖箱密信", to: "柳青鸢" },
    onReach: { exp: 2 },
  }],
};

function setup(actImpl) {
  const logs = [];
  const advanced = [];
  const deps = {
    act: actImpl,
    apiCfg: {},
    addLog: (lines) => logs.push(...lines),
    captureUndo: () => {},
    // 测试直调 execQuestTrigger——forceAdvanceQuest 用注入的记账 mock，
    // 真正的闸（questAdvanceBlocker）走真实 gameStore 状态。
    forceAdvanceQuest: (quest, flag) => { advanced.push(flag); return true; },
  };
  return { deps, logs, advanced };
}

beforeEach(() => {
  gameStore.setState({
    questProgress: { q_narr_test: { status: "active", stageIndex: 0 } },
    inv: [{ name: "镖箱密信" }],
    flags: [],
    room: { name: "锦官城", npcs: [{ name: "柳青鸢" }] },
    innerRoomName: null,
    varTree: {},
  });
});

describe("叙事未落地不推进不发奖", () => {
  it("act 返回 ok:false（天机暂阻）——quest 不推进、不写推进日志、旗不落", async () => {
    const { deps, logs, advanced } = setup(async () => ({ ok: false }));
    await execQuestTrigger(deps, { quest: QUEST, stage: QUEST.stages[0], isNewlyGiven: false });
    expect(advanced).toHaveLength(0); // 不推进不发奖
    expect(logs.some((l) => l.text.includes("任务推进"))).toBe(false);
    expect(logs.some((l) => l.text.includes("天机暂阻"))).toBe(true);
  });

  it("act 返回 ok:true——推进、写推进日志", async () => {
    const { deps, logs, advanced } = setup(async () => ({ ok: true }));
    await execQuestTrigger(deps, { quest: QUEST, stage: QUEST.stages[0], isNewlyGiven: false });
    expect(advanced).toEqual(["q_narr_f1"]);
    expect(logs.some((l) => l.text.includes("任务推进") || l.text.includes("任务开启"))).toBe(true);
  });
it("act 返回空叙事 narrated:false——视为天机未落，不推进可重试", async () => {
    const { deps, logs, advanced } = setup(async () => ({ ok: true, narrated: false }));
    await execQuestTrigger(deps, { quest: QUEST, stage: QUEST.stages[0], isNewlyGiven: false });
    expect(advanced).toHaveLength(0);
    expect(logs.some((l) => l.text.includes("天机暂阻"))).toBe(true);
  });

  it("交付指令不带送礼句式——intake 不会把交付件当礼物转走", async () => {
    const cmds = [];
    const { deps } = setup(async (cmd) => { cmds.push(cmd); return { ok: true, narrated: true }; });
    await execQuestTrigger(deps, { quest: QUEST, stage: QUEST.stages[0], isNewlyGiven: false });
    expect(cmds[0]).not.toMatch(/交给|把「/);
  });

  it("undo 快照不二次覆盖——推进时传 skipCaptureUndo（快照已在叙事前捕获）", async () => {
    const calls = [];
    const deps = {
      act: async () => ({ ok: true, narrated: true }),
      apiCfg: {},
      addLog: () => {},
      captureUndo: () => {},
      forceAdvanceQuest: (quest, flag, opts) => { calls.push(opts); return true; },
    };
    await execQuestTrigger(deps, { quest: QUEST, stage: QUEST.stages[0], isNewlyGiven: false });
    expect(calls[0]?.skipCaptureUndo).toBe(true);
  });
});
