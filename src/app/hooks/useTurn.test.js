import { expect, it, vi } from "vitest";
import { createScheduler } from "../../engine/commands/commandScheduler.js";
import { gameActions, gameStore, initGameStore } from "../../store/gameStore.js";
import { PHASE, turnMonitor } from "../../infra/turnMonitor.js";
import { playTurn } from "../../engine/playTurn.js";
import { bindTurnAi } from "../../engine/ports/ai.js";
import { createCoalescedCheck, createWorldRules } from "../../engine/worldRules.js";
import { estateAnnouncementRule } from "../../domain/rules/quests/rules.js";
import { applyResult } from "../../features/run.js";
import { useAiInspect } from "./useAiInspect.js";
import { useTurn } from "./useTurn.js";
import { featureCtx } from "../runtime/gameRuntime.js";

vi.mock("react", async (importOriginal) => ({
  ...await importOriginal(),
  useCallback: fn => fn,
  useMemo: fn => fn(),
  useState: value => [value, vi.fn()],
  useRef: current => ({ current }),
  useEffect: vi.fn(),
}));
vi.mock("../../engine/playTurn.js", async (importOriginal) => ({
  ...await importOriginal(),
  playTurn: vi.fn(),
}));
vi.mock("../../infra/inspectCache.js", () => ({
  getCachedInspect: () => ({ text: "旧钥匙上系着褪色的红绳。" }),
  setCachedInspect: vi.fn(),
}));

it("keeps the key inspection's estate announcement open until its narration commits", async () => {
  const [room, char] = [{ name: "曲措乡", npcs: [] }, { name: "行旅" }];
  const effectiveSpecialNow = { 魅力: 10 };
  const onTurnsInvalidated = vi.fn(() => vi.fn());
  initGameStore({ flags: [], inv: ["溪边小屋钥匙"], questProgress: {}, room, char });
  const waitTimerRef = { current: null };
  const state = gameStore.getState();
  const commands = createScheduler();
  useTurn({
    ...state, apiCfg: {}, preset: {}, convo: [], addLog: vi.fn(),
    effectiveSpecialNow, onTurnsInvalidated,
    waitTimerRef, turnGenerationRef: { current: 0 }, dispatchCommand: commands.dispatch,
    pendDirRef: {}, outerDepartRef: {}, pickupJudgmentRef: {}, collectGrantedRef: {},
    varTreeRef: { current: {} }, timeRef: { current: 1 },
    setInput: vi.fn(), setCmdHistory: vi.fn(), setHistIdx: vi.fn(), setLoading: vi.fn(),
    setWaitSecs: vi.fn(), noteAction: vi.fn(),
  });
  const gate = Promise.withResolvers();
  playTurn.mockImplementation(async ({ _trace }) => {
    const ai = bindTurnAi({ chat: () => gate.promise }, _trace);
    await ai.chat([], { model: "estate-model", callLabel: "主叙事" });
    turnMonitor.transition(_trace, PHASE.COMMIT);
    return { ok: true };
  });
  let narration;
  const runner = createWorldRules([estateAnnouncementRule], {
    getState: gameStore.getState,
    applyResult: result => applyResult({
      gameActions,
      act: (...args) => { narration = featureCtx().act(...args); },
    }, result),
  });
  const scheduler = createCoalescedCheck(runner.check);
  const unsubscribe = gameStore.subscribe(scheduler.schedule);
  try {
    const { inspectItem } = useAiInspect({ char, addLog: vi.fn(), setFlags: gameActions.setFlags });
    await inspectItem("item", "溪边小屋钥匙");
    // 四段式拆分后 act 抵达 playTurn 多了几跳微任务，先排空再断言（行为不变，只是晚几拍）。
    await new Promise(r => setTimeout(r, 0));
    expect(gameStore.getState().flags).toContain("tutorial_estate_announced");
    expect(playTurn).toHaveBeenCalledOnce();
    expect(playTurn.mock.calls[0][0].onTurnsInvalidated).toBe(onTurnsInvalidated);
    const pending = turnMonitor.getSnapshot().current;
    gate.resolve({ text: "四宅任务已开启。" });
    const [outcome] = await Promise.allSettled([narration]);
    expect(playTurn.mock.calls[0][0].effectiveSpecialNow).toBe(effectiveSpecialNow);
    expect.soft(pending).toMatchObject({ phase: PHASE.AI_WAIT, background: false, model: "estate-model" });
    expect(outcome).toEqual({ status: "fulfilled", value: { ok: true, stale: false, narrated: false } }); // act 契约：返回成败回执+叙事落地标记，任务面板据此在叙事落地后才推进发奖
    const completed = turnMonitor.getSnapshot().current;
    expect(completed.phases).toEqual([PHASE.MACHINE, PHASE.AI_WAIT, PHASE.COMMIT, PHASE.DONE]);
    expect(completed.nodes).toContainEqual(expect.objectContaining({
      kind: "ai", model: "estate-model", pipeline: expect.objectContaining({ turnId: completed.id }),
    }));
    const rules = turnMonitor.getTrees().find(tree => tree.background && tree.source === "world-rules");
    expect(completed.parentId).toBe(rules.id);
    expect(rules.nodes).toContainEqual(expect.objectContaining({ layer: "rules", label: estateAnnouncementRule.id }));
  } finally {
    clearInterval(waitTimerRef.current);
    unsubscribe();
    scheduler.dispose();
    turnMonitor.clear();
  }
});


it("effectReceipt 结构化动作：已注册命令、走调度队列、回合落幕才执行", async () => {
  const { COMMANDS } = await import("../../infra/commands.js");
  expect(COMMANDS.effectReceipt).toBeTruthy(); // 已注册，dispatch 不再抛 Unregistered command
  initGameStore({
    flags: [], inv: [{ id: "it_x1", name: "铁剑", category: "weapon", quality: "白", equipped: false }],
    questProgress: {}, room: { name: "曲措乡", npcs: [] }, char: { name: "行旅" },
  });
  const waitTimerRef = { current: null };
  const commands = createScheduler();
  const turn = useTurn({
    ...gameStore.getState(), apiCfg: {}, preset: {}, convo: [], addLog: vi.fn(),
    effectiveSpecialNow: {}, onTurnsInvalidated: vi.fn(() => vi.fn()), captureUndo: vi.fn(),
    waitTimerRef, turnGenerationRef: { current: 0 }, dispatchCommand: commands.dispatch,
    pendDirRef: {}, outerDepartRef: {}, pickupJudgmentRef: {}, collectGrantedRef: {},
    varTreeRef: { current: {} }, timeRef: { current: 1 },
    setInput: vi.fn(), setCmdHistory: vi.fn(), setHistIdx: vi.fn(), setLoading: vi.fn(),
    setWaitSecs: vi.fn(), noteAction: vi.fn(),
  });
  try {
    // 占用调度器模拟在途叙事回合（AI_TURN 未落幕）
    const blocker = Promise.withResolvers();
    void commands.dispatch("typedAction", () => blocker.promise);
    await new Promise(r => setTimeout(r, 0));
    // 回合进行中点落账卡：排队不立即执行，且不抛错
    void turn.act({ type: "effectReceipt", op: "equip", kind: "grant_item", factId: "F1", itemId: "it_x1", name: "铁剑" });
    await new Promise(r => setTimeout(r, 10));
    expect(gameStore.getState().inv[0].equipped).not.toBe(true);
    // 阻塞解除后排队的动作执行，佩挂生效
    blocker.resolve();
    await new Promise(r => setTimeout(r, 30));
    expect(gameStore.getState().inv[0].equipped).toBe(true);
  } finally {
    clearInterval(waitTimerRef.current);
    turnMonitor.clear();
    commands.dispose?.();
  }
});

// WO-16F-F2c 交互意向消费：playTurn resolve 后才 runDeferred；stale/不 ok 不消费
function useDeferredTurnHarness({ playTurnResult, intentRouterRef }) {
  initGameStore({ flags: [], inv: [], questProgress: {}, room: { name: "曲措乡", npcs: [] }, char: { name: "行旅" } });
  const waitTimerRef = { current: null };
  const state = gameStore.getState();
  const commands = createScheduler();
  const hooks = useTurn({
    ...state, apiCfg: {}, preset: {}, convo: [], addLog: vi.fn(),
    effectiveSpecialNow: {}, onTurnsInvalidated: vi.fn(() => vi.fn()), captureUndo: vi.fn(),
    waitTimerRef, turnGenerationRef: { current: 0 }, dispatchCommand: commands.dispatch,
    pendDirRef: {}, outerDepartRef: {}, pickupJudgmentRef: {}, collectGrantedRef: {},
    varTreeRef: { current: {} }, timeRef: { current: 1 },
    setInput: vi.fn(), setCmdHistory: vi.fn(), setHistIdx: vi.fn(), setLoading: vi.fn(),
    setWaitSecs: vi.fn(), noteAction: vi.fn(), intentRouterRef,
  });
  return { hooks, waitTimerRef };
}

it("WO-16F-F2c：deferredIntents 在 playTurn resolve 后映射 runDeferred 消费（duel→切磋/trade→购买）", async () => {
  const runDeferred = vi.fn();
  const routerFn = Object.assign(vi.fn(), { runDeferred });
  const intentRouterRef = { current: routerFn };
  playTurn.mockImplementation(async () => ({
    ok: true,
    turn: { deferredIntents: [
      { kind: "duel", target: "铁匠", text: "切磋" },
      { kind: "trade", target: "掌柜", text: "问价" },
    ] },
  }));
  const { hooks, waitTimerRef } = useDeferredTurnHarness({ intentRouterRef });
  try {
    await hooks.act("跟铁匠切磋再问问掌柜", [], {});
    // 一回合只发起一场交互（单例 UI 防顶掉）：只接输入序第一场切磋，交易留待下回
    expect(runDeferred).toHaveBeenCalledTimes(1);
    expect(runDeferred.mock.calls[0][0]).toMatchObject({ kind: "切磋", target: "铁匠" });
    expect(runDeferred.mock.calls[0][1]).toBe(true);
    // WO-16F-F2c Review 修：deferred 消费是同一回合叙事后续接，必须 skipCaptureUndo——
    // 不得覆盖本回合开头的撤销检查点（按钮老路无第三参照旧捕获）。
    expect(runDeferred.mock.calls[0][2]).toEqual({ skipCaptureUndo: true });
  } finally {
    clearInterval(waitTimerRef.current);
    turnMonitor.clear();
  }
});

it("WO-16F-F2c：result 不 ok / 无 deferredIntents 时不消费", async () => {
  const runDeferred = vi.fn();
  const routerFn = Object.assign(vi.fn(), { runDeferred });
  const intentRouterRef = { current: routerFn };
  playTurn.mockImplementation(async () => ({ ok: false, error: new Error("boom"), turn: { deferredIntents: [{ kind: "duel", target: "铁匠", text: "" }] } }));
  const { hooks, waitTimerRef } = useDeferredTurnHarness({ intentRouterRef });
  try {
    await hooks.act("打铁匠", [], {});
    expect(runDeferred).not.toHaveBeenCalled();
  } finally {
    clearInterval(waitTimerRef.current);
    turnMonitor.clear();
  }
});

it("B02：判官侧 turnRefused 早退不装撤销点、解除 loading 且不消费 deferredIntents/noteAction", async () => {
  const runDeferred = vi.fn();
  const routerFn = Object.assign(vi.fn(), { runDeferred });
  const intentRouterRef = { current: routerFn };
  const install = vi.fn();
  const discard = vi.fn();
  const captureUndo = Object.assign(vi.fn(), { deferred: vi.fn(() => ({ install, discard })) });
  const setLoading = vi.fn();
  const noteAction = vi.fn();
  initGameStore({ flags: [], inv: [], questProgress: {}, room: { name: "曲措乡", npcs: [] }, char: { name: "行旅" }, time: 17 });
  const waitTimerRef = { current: null };
  const commands = createScheduler();
  const hooks = useTurn({
    ...gameStore.getState(), apiCfg: {}, preset: {}, convo: [], addLog: vi.fn(),
    effectiveSpecialNow: {}, onTurnsInvalidated: vi.fn(() => vi.fn()), captureUndo,
    waitTimerRef, turnGenerationRef: { current: 0 }, dispatchCommand: commands.dispatch,
    pendDirRef: {}, outerDepartRef: {}, pickupJudgmentRef: {}, collectGrantedRef: {},
    varTreeRef: { current: {} }, timeRef: { current: 17 },
    setInput: vi.fn(), setCmdHistory: vi.fn(), setHistIdx: vi.fn(), setLoading,
    setWaitSecs: vi.fn(), noteAction, intentRouterRef,
  });
  playTurn.mockImplementation(async () => ({
    ok: true, done: true, turnRefused: true, refuseKind: "own_team_spar",
  }));
  try {
    const out = await hooks.act("跟白栖雪切磋", [], {});
    expect(out).toEqual({ ok: true, stale: false, narrated: false, turnRefused: true });
    expect(discard).toHaveBeenCalledTimes(1);
    expect(install).not.toHaveBeenCalled();
    expect(setLoading).toHaveBeenLastCalledWith(false);
    expect(noteAction).not.toHaveBeenCalled();
    expect(runDeferred).not.toHaveBeenCalled();
    expect(gameStore.getState().time).toBe(17);
  } finally {
    clearInterval(waitTimerRef.current);
    turnMonitor.clear();
  }
});
