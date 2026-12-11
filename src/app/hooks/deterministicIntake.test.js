import { beforeEach, describe, expect, it, vi } from "vitest";
import { gameActions, gameStore, initGameStore } from "../../store/gameStore.js";
import { QUCUO_QUESTS } from "../../domain/data/quests/qucuoQuests.js";
import { createQuestProgress } from "../../domain/rules/quests/questEngine.js";
import { initialNarratorState } from "../../domain/rules/narrator/narrator.js";
import { createScheduler } from "../../engine/commands/commandScheduler.js";
import { withAI } from "../../engine/ports/withAI.js";
import { bindTurnRuntime } from "../../features/turnRuntime.js";
import { getTurnContext, PHASE, turnMonitor, withTurnContext } from "../../infra/turnMonitor.js";
import { resetRuntime } from "../runtime/gameRuntime.js";
import { useQuestPanel } from "./useQuestPanel.js";
import { useTurn } from "./useTurn.js";

const apiCfg = {
  apiType: "openai", model: "test-main", extractionModel: "test-intake",
  streamEnabled: false, extractionEnabled: true, judgePipelineEnabled: true,
  targetWordCount: 200, contextWindow: 20, intentBudgets: {}, callTokenLimits: {},
  bookkeepEnabled: false, questTriggerMode: "prompt",
};
vi.mock("react", async (importOriginal) => ({
  ...await importOriginal(),
  useCallback: (fn) => fn,
  useMemo: (fn) => fn(),
  useRef: (current) => ({ current }),
}));
vi.mock("../../engine/ports/withAI.js", () => ({ withAI: vi.fn() }));
vi.mock("../../engine/ports/ai.js", async (importOriginal) => ({
  ...await importOriginal(),
  loadConfig: () => ({ ...apiCfg, apiKey: "test-only" }),
}));
bindTurnRuntime({ getTurnContext, PHASE, turnMonitor, withTurnContext });

const yun = { id: "pool_oc_adv_yunwuyue", name: "云无月", innerRoom: "村口" };
const quest = QUCUO_QUESTS.find(({ id }) => id === "sutang_1_xibian");
const stage = quest.stages.find(({ id }) => id === "s3_pot");
const stageIndex = quest.stages.indexOf(stage);
const pot = { id: "test-pot", name: "苏家老铜锅" };
const entry = { quest, stage, isNewlyGiven: false };
const prose = "苏唐抬起头，从你手里接过铜锅。";
const callIds = () => withAI.mock.calls.map(([id]) => id);

function useTestTurn(state = {}, cfg = apiCfg) {
  initGameStore({
    room: { name: "鱼定村", npcs: [yun], items: [], exits: [] }, innerRoomName: "村口",
    char: { name: "行旅", hp: [100, 100], money: 30, special: { 气运: 5 } },
    inv: [], exp: 0, pot: 0, skills: [], dao: { karma: 0, jie: 0 }, flags: [],
    questProgress: {}, varTree: { 角色: {}, 世界: {} }, convo: [], log: [], time: 6,
    mapData: {}, preset: { scenario: "测试剧本" }, narrator: initialNarratorState(),
    ...state,
  });
  const captureUndo = vi.fn();
  const undo = { install: vi.fn(), discard: vi.fn(), release: vi.fn() };
  captureUndo.deferred = vi.fn(() => undo);
  const addLog = (lines) => gameActions.setLog((prev) => [...prev, ...lines]);
  const { act } = useTurn({
    apiCfg: cfg, interactMode: "action", addLog, captureUndo,
    dispatchCommand: createScheduler().dispatch,
    turnGenerationRef: { current: 0 }, waitTimerRef: { current: null },
    autoTravelRef: { current: false }, intentRouterRef: { current: null },
    setVarTree: gameActions.setVarTree, setInput: vi.fn(), setCmdHistory: vi.fn(),
    setHistIdx: vi.fn(), setActiveTarget: vi.fn(), setLoading: vi.fn(), setWaitSecs: vi.fn(),
    noteAction: vi.fn(), setCommandPhase: vi.fn(), setPendingQuestBranch: vi.fn(),
  });
  return { act, undo, ...useQuestPanel({ act, apiCfg: cfg, addLog, captureUndo }) };
}

function useDeliveryTurn(overrides = {}, cfg) {
  return useTestTurn({
    room: { name: "鱼定村", npcs: [{ name: "苏唐", innerRoom: "村口" }], items: [], exits: [] },
    inv: [pot, pot], flags: ["quest_sutang1_gather", "quest_sutang1_help_win", "quest_sutang1_accept_key"],
    questProgress: { [quest.id]: { ...createQuestProgress(quest.id), currentStageIndex: stageIndex } },
    ...overrides,
  }, cfg);
}

const renderTurn = useTestTurn;
const renderDelivery = useDeliveryTurn;

beforeEach(() => {
  resetRuntime();
  withAI.mockReset().mockImplementation(async (id) => id === "turn.intake"
    ? { ok: true, data: { read: "", refIds: [], actions: [], proposals: [] } }
    : { ok: true, text: id === "turn.main" ? `${prose}\n---SEAL---\n{"fills":{}}` : "她的衣袂沾着薄霜。" });
});

describe("输入栏的端详", () => {
  it("旧 LOOK 编号在场且唯一，只跑主叙事", async () => {
    const { act } = renderTurn();
    expect(await act(`look ${yun.id}`)).toMatchObject({ narrated: true });
    expect(callIds()).toEqual(["turn.main"]);
    expect(gameStore.getState().time).toBe(7);
  });

  it("点名整句仍走单次 2000 token 的独立端详", async () => {
    const { act } = renderTurn();
    await act("端详云无月");
    await vi.waitFor(() => expect(callIds()).toEqual(["storyteller.flavor"]));
    expect(withAI.mock.calls[0][1]).toMatchObject({ callLabel: "端详描写", maxTokens: 2000 });
    expect(gameStore.getState().convo.at(-1).kind).toBe("look");
  });

  it.each([
    ["看 云无月，再把铜锅交给苏唐", "村口"],
    ["look pool_oc_adv_yunwuyue", "废弃小屋"],
    ["端详那个人", "村口"],
    ["❢ 溪边借灶", "村口"],
  ])("仍通过前哨处理 %s", async (cmd, innerRoomName) => {
    const { act } = renderTurn({ innerRoomName });
    expect(await act(cmd)).toMatchObject({ narrated: true });
    expect(callIds()).toContain("turn.intake");
    expect(gameStore.getState().flags).not.toContain(stage.completionFlag);
  });
});

describe("溪边借灶的真实任务面板入口", () => {
  it("跳过前哨，叙事成功后只交一口锅、领一次奖励", async () => {
    const { triggerQuestFromPanel, undo } = renderDelivery();
    await Promise.all([triggerQuestFromPanel(entry), triggerQuestFromPanel(entry)]);
    await triggerQuestFromPanel(entry);
    const { inv, exp, flags, questProgress } = gameStore.getState();
    expect(callIds()).toEqual(["turn.main"]);
    expect(inv).toEqual([pot]);
    expect(exp).toBe(2);
    expect(flags.filter((flag) => flag === stage.completionFlag)).toHaveLength(1);
    expect(questProgress[quest.id].currentStageIndex).toBe(stageIndex + 1);
    expect(undo.install).toHaveBeenCalledOnce();
  });

  it.each([{ inv: [] }, { innerRoomName: "废弃小屋" }])("缺件或异地时不叙事、不结算：%o", async (overrides) => {
    const { triggerQuestFromPanel } = renderDelivery(overrides);
    await triggerQuestFromPanel(entry);
    expect(callIds()).toEqual([]);
    expect(gameStore.getState()).toMatchObject({ exp: 0, time: 6, inv: overrides.inv || [pot, pot] });
    expect(gameStore.getState().flags).not.toContain(stage.completionFlag);
  });

  it("空叙事回滚，交付、旗、奖励与撤销点均无变化", async () => {
    withAI.mockResolvedValue({ ok: true, text: "---SEAL---\n{}" });
    const { triggerQuestFromPanel, undo } = renderDelivery();
    await triggerQuestFromPanel(entry);
    expect([...new Set(callIds())]).toEqual(["turn.main"]);
    expect(gameStore.getState()).toMatchObject({ inv: [pot, pot], exp: 0, time: 6, convo: [] });
    expect(gameStore.getState().flags).not.toContain(stage.completionFlag);
    expect(undo.install).not.toHaveBeenCalled();
  });

  it("分支按钮只按所选分支发一把钥匙", async () => {
    const keyStage = quest.stages[stageIndex - 1];
    const choice = keyStage.choices.find(({ flag }) => flag === "quest_sutang1_accept_key");
    const { triggerQuestChoice } = renderDelivery({
      inv: [], flags: ["quest_sutang1_gather", "quest_sutang1_help_win"],
      questProgress: { [quest.id]: { ...createQuestProgress(quest.id), currentStageIndex: stageIndex - 1 } },
    });
    await triggerQuestChoice({ quest, stage: keyStage }, choice);
    expect(callIds()).toEqual(["turn.main"]);
    expect(gameStore.getState().inv.map(({ name }) => name)).toEqual(["废弃小屋钥匙"]);
    expect(gameStore.getState().flags).toContain(choice.flag);
  });

  it("单调用模式也只使用正文，模型回执不能先落旗或再扣货", async () => {
    withAI.mockResolvedValue({ ok: true, text: JSON.stringify({
      output: [prose], flags_add: [stage.completionFlag], items_rm: [pot.name], exp: 40,
    }) });
    const { triggerQuestFromPanel } = renderDelivery({}, { ...apiCfg, extractionEnabled: false });
    await triggerQuestFromPanel(entry);
    expect(callIds()).toEqual(["turn.main"]);
    expect(gameStore.getState()).toMatchObject({ inv: [pot], exp: 2 });
  });
});
