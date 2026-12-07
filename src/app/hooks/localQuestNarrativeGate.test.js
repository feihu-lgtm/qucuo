// 不许预制正文：本地任务（localOnly）推进也要 AI 写成正文才落账——
// 预制 narration/description 只作提示词进 forcedEvent，不得直接打进正文。
import { describe, expect, it, vi, beforeEach } from "vitest";
import { gameStore } from "../../store/gameStore.js";
import { playLocalQuestStage } from "../../features/quest/logic.js";
import { bindTurnRuntime } from "../../features/turnRuntime.js";
import { getTurnContext, PHASE, turnMonitor, withTurnContext } from "../../infra/turnMonitor.js";

bindTurnRuntime({ getTurnContext, PHASE, turnMonitor, withTurnContext });

vi.mock("react", async (importOriginal) => ({
  ...await importOriginal(),
  useCallback: (fn) => fn,
  useMemo: (fn) => fn(),
  useState: (value) => [value, vi.fn()],
  useRef: (current) => ({ current }),
  useEffect: vi.fn(),
}));

const { execQuestTrigger, runQuestChoice } = await import("./useQuestPanel.js");

const PREFAB = "唐三少拨开算盘冷笑一声——这段预制描写只许当提示词";
const PICK = "预制分支叙述：你翻窗而入";
const QUEST = {
  id: "lq_narr_test", title: "暗巷来客", giver: "唐三少", localOnly: true,
  stages: [
    { id: "s1", description: PREFAB, completionFlag: "lq_narr_f1", onReach: { exp: 2 } },
    {
      id: "s2", description: "第二段", completionFlag: ["lq_narr_f2"],
      choices: [{ label: "翻窗", flag: "lq_narr_f2", narration: PICK, resolve: "none" }],
    },
  ],
};

function deps(actImpl) {
  const logs = [];
  const cmds = [];
  return {
    logs, cmds,
    ctx: {
      act: async (cmd, _a, opts) => { cmds.push({ cmd, opts }); return actImpl(); },
      apiCfg: {},
      addLog: (lines) => logs.push(...lines),
      captureUndo: () => {},
      forceAdvanceQuest: () => { throw new Error("本地任务不走非本地推进"); },
      setPendingQuestBranch: vi.fn(), setDuelingNpc: vi.fn(), setActivePersuasion: vi.fn(),
    },
  };
}

const flags = () => gameStore.getState().flags || [];
const allText = (logs) => logs.map((line) => line.text).join("\n");

beforeEach(() => {
  gameStore.setState({
    questProgress: {},
    inv: [],
    flags: [],
    room: { name: "锦官城", npcs: [{ name: "唐三少" }] },
    innerRoomName: null,
    varTree: {},
    char: { money: 100 },
  });
});

describe("本地任务推进：叙事先行、正文不预制", () => {
  it("playLocalQuestStage 不把预制描写打进日志，只交出提示词", () => {
    const result = playLocalQuestStage(gameStore.getState(), QUEST);
    expect(result.narrationPrompt).toContain(PREFAB);
    expect(result.narrationPrompt).toContain("过程描写规范");
    expect(allText(result.logs)).not.toContain(PREFAB);
  });

  it("AI 天机暂阻——不推进、不落旗、预制描写不进正文", async () => {
    const { ctx, logs, cmds } = deps(() => ({ ok: false }));
    await execQuestTrigger(ctx, { quest: QUEST, stage: QUEST.stages[0], isNewlyGiven: true });
    expect(cmds).toHaveLength(1);
    expect(flags()).not.toContain("lq_narr_f1");
    expect(gameStore.getState().questProgress.lq_narr_test).toBeUndefined();
    expect(allText(logs)).toContain("天机暂阻");
    expect(allText(logs)).not.toContain(PREFAB);
  });

  it("空叙事 narrated:false 同样不推进", async () => {
    const { ctx } = deps(() => ({ ok: true, narrated: false }));
    await execQuestTrigger(ctx, { quest: QUEST, stage: QUEST.stages[0], isNewlyGiven: true });
    expect(flags()).not.toContain("lq_narr_f1");
  });

  it("AI 写成——预制描写只进 forcedEvent 提示词，推进落旗", async () => {
    const { ctx, logs, cmds } = deps(() => ({ ok: true, narrated: true }));
    await execQuestTrigger(ctx, { quest: QUEST, stage: QUEST.stages[0], isNewlyGiven: true });
    expect(cmds[0].opts.forcedEvent).toContain(PREFAB);
    expect(cmds[0].opts.forcedEventNpc).toBe("唐三少");
    expect(flags()).toContain("lq_narr_f1");
    expect(allText(logs)).not.toContain(PREFAB);
  });

  it("分支 narration 同样只作提示词，AI 失败不推进", async () => {
    gameStore.setState({ flags: ["lq_narr_f1"], questProgress: { lq_narr_test: { questId: "lq_narr_test", status: "active", currentStageIndex: 1 } } });
    const fail = deps(() => ({ ok: false }));
    await runQuestChoice(fail.ctx, { quest: QUEST, stage: QUEST.stages[1] }, QUEST.stages[1].choices[0]);
    expect(flags()).not.toContain("lq_narr_f2");
    expect(allText(fail.logs)).not.toContain(PICK);

    const ok = deps(() => ({ ok: true, narrated: true }));
    await runQuestChoice(ok.ctx, { quest: QUEST, stage: QUEST.stages[1] }, QUEST.stages[1].choices[0]);
    expect(ok.cmds[0].opts.forcedEvent).toContain(PICK);
    expect(flags()).toContain("lq_narr_f2");
    expect(allText(ok.logs)).not.toContain(PICK);
  });

  it("闸不过（发布人不在场）——不请 AI、不推进", async () => {
    gameStore.setState({ room: { name: "锦官城", npcs: [] } });
    const { ctx, cmds } = deps(() => ({ ok: true, narrated: true }));
    await execQuestTrigger(ctx, { quest: QUEST, stage: QUEST.stages[0], isNewlyGiven: true });
    expect(cmds).toHaveLength(0);
    expect(flags()).not.toContain("lq_narr_f1");
  });
});

// F3 撤销点改造：narrateLocalStage 调用方行为——成功撤销点后无叙事、失败不留撤销点。
describe("F3 撤销点：本地任务调用方行为", () => {
  const mkUndoRef = () => {
    const ref = { current: null };
    const captureUndo = () => {
      const prev = ref.current;
      const snapshot = JSON.parse(JSON.stringify({ flags: gameStore.getState().flags || [] }));
      ref.current = snapshot;
      return {
        snapshot,
        discard: () => { if (ref.current === snapshot) ref.current = prev ?? null; },
      };
    };
    return { ref, captureUndo };
  };

  it("成功推进：撤销点保留且捕在行动前（快照无本步旗）", async () => {
    const { ctx } = deps(() => ({ ok: true, narrated: true }));
    const { ref, captureUndo } = mkUndoRef();
    ctx.captureUndo = captureUndo;
    await execQuestTrigger(ctx, { quest: QUEST, stage: QUEST.stages[0], isNewlyGiven: true });
    expect(flags()).toContain("lq_narr_f1");
    expect(ref.current).not.toBeNull();
    expect(ref.current.flags).not.toContain("lq_narr_f1");
  });

  it("AI 失败：discard 丢弃本点，上一格回滚点原样保留", async () => {
    const { ctx } = deps(() => ({ ok: false }));
    const { ref, captureUndo } = mkUndoRef();
    const prevPoint = { flags: ["older"] };
    ref.current = prevPoint;
    ctx.captureUndo = captureUndo;
    await execQuestTrigger(ctx, { quest: QUEST, stage: QUEST.stages[0], isNewlyGiven: true });
    expect(ref.current).toBe(prevPoint);
  });

  it("空叙事 narrated:false：同样 discard 不留点", async () => {
    const { ctx } = deps(() => ({ ok: true, narrated: false }));
    const { ref, captureUndo } = mkUndoRef();
    const prevPoint = { flags: [] };
    ref.current = prevPoint;
    ctx.captureUndo = captureUndo;
    await execQuestTrigger(ctx, { quest: QUEST, stage: QUEST.stages[0], isNewlyGiven: true });
    expect(ref.current).toBe(prevPoint);
  });
});
