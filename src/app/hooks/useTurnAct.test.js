import { beforeEach, describe, expect, it, vi } from "vitest";
import { gameStore, initGameStore } from "../../store/gameStore.js";
import { turnMonitor } from "../../infra/turnMonitor.js";
import { playTurn } from "../../engine/playTurn.js";
import { loadSquares } from "../../domain/rules/map/mapSquares.js";
import { useTurn } from "./useTurn.js";
import { createUndoController } from "./useUndo.js";
import { narrateBeat, UNDO_CLEARED_TEXT } from "./narrativeBeat.js";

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
vi.mock("../../features/npc/companionChatter.js", async (importOriginal) => ({
  ...(await importOriginal()),
  companionChatterTick: vi.fn(() => Promise.resolve(null)),
}));

function useTestTurn(stateOverrides = {}, argOverrides = {}) {
  initGameStore({
    flags: [], inv: [], questProgress: {}, convo: [],
    room: { name: "曲措乡", npcs: [], items: [] },
    char: { name: "行旅", special: { 气运: 5 } },
    varTree: { 角色: {}, 世界: {} },
    time: 6,
    ...stateOverrides,
  });
  const args = {
    ...gameStore.getState(), apiCfg: {}, preset: {}, convo: [],
    addLog: vi.fn(), talkToNarrator: vi.fn(), narrator: {},
    interactMode: "action", pendingTalks: 0, changePendingTalks: vi.fn(),
    activeGroundItem: null, lastMoveRef: { current: 0 }, captureUndo: vi.fn(),
    turnGenerationRef: { current: 0 }, talkBusyRef: { current: false },
    setCmdHistory: vi.fn(), setHistIdx: vi.fn(), setFlags: vi.fn(), setInput: vi.fn(),
    setLoading: vi.fn(), waitTimerRef: { current: null }, setWaitSecs: vi.fn(),
    pendDirRef: { current: null },
    noteAction: vi.fn(), roomMapRef: { current: {} }, innerRoomName: null,
    collectGrantedRef: { current: [] }, clearRouteQueue: vi.fn(), setCommandPhase: vi.fn(),
    outerDepartRef: { current: null }, varTreeRef: { current: {} },
    pickupJudgmentRef: { current: null }, pickupExtractionFailedRef: { current: false },
    prerunSquares: vi.fn(), dayMaterialRef: { current: {} },
    roundsSinceLastSaveRef: { current: 0 }, playedThisSessionRef: { current: false },
    gambleTalkCtx: { current: null }, timeRef: { current: 6 },
    intentRouterRef: { current: null },
    setVarTree: vi.fn(), setGambleNegotiation: vi.fn(), setChar: vi.fn(),
    setDao: vi.fn(), setExp: vi.fn(), setPot: vi.fn(), setSkills: vi.fn(),
    setMapData: vi.fn(), setTime: vi.fn(), setPendingQuestBranch: vi.fn(),
    setConvo: vi.fn(), jotNote: vi.fn(), setLog: vi.fn(),
    dispatchCommand: vi.fn(),
    ...argOverrides,
  };
  const { act } = useTurn(args);
  return { act, args };
}

beforeEach(() => {
  playTurn.mockReset().mockResolvedValue({ ok: true });
});

describe("act 调度器进入", () => {
  // 契约：非 schedulerManaged 的输入不直接跑回合，先分类命令丢给 dispatchCommand。
  it.each([
    ["typedAction", "四处看看风景", {}],
    ["mapMovement", "n", {}],
    ["mapMovement", "走向广场", { opts: { forceLayer: "inner" } }],
    ["actDialogue", "聊聊家常", { interactMode: "talk" }],
    // talk 模式现在也走自动分流：非搭话句（如攻击）按行动扣回合
    ["typedAction", "攻击他", { interactMode: "talk" }],
    ["actWhisper", "旁白在吗", { interactMode: "whisper" }],
    ["actSettle", "拜师父为师", { opts: { settle: true } }],
    ["autoTravel", "去喇嘛庙", { opts: { autoTravel: true } }],
    ["localHelp", "help", {}],
    ["localRoomLook", "look", { room: { name: "鱼定村", npcs: [], items: [] }, seedLook: true }],
  ])("classifies %s and dispatches instead of running a turn", async (expectedId, cmd, { interactMode, room, opts, seedLook }) => {
    if (seedLook) loadSquares({ "鱼定村": { day: 0, lookText: "石板街上人来人往。" } });
    const { act, args } = useTestTurn(room ? { room } : {}, interactMode ? { interactMode } : {});

    await act(cmd, [], opts || {});

    expect(args.dispatchCommand).toHaveBeenCalledTimes(1);
    expect(args.dispatchCommand.mock.calls[0][0]).toBe(expectedId);
    expect(playTurn).not.toHaveBeenCalled();
    expect(args.setInput).toHaveBeenCalledWith("");
  });

  // 契约：dispatchCommand 拿到的 runner 再进 act（schedulerManaged），最终到 playTurn。
  it("re-enters act through the dispatched runner and reaches playTurn", async () => {
    const { act, args } = useTestTurn();
    await act("四处看看风景");

    const runner = args.dispatchCommand.mock.calls[0][1];
    await runner();

    expect(playTurn).toHaveBeenCalledTimes(1);
    expect(playTurn.mock.calls[0][1]).toBe("四处看看风景");
  });

  // 契约：displayCmd 替换排队时展示的命令文本。
  it("shows displayCmd in the queue instead of the raw command", async () => {
    const { act, args } = useTestTurn();

    await act("内部指令", [], { displayCmd: "给玩家看的话" });

    expect(args.dispatchCommand.mock.calls[0][2]).toEqual({ displayText: "给玩家看的话" });
  });
});

describe("act 分支短路", () => {
  // 契约：META_QUERY（regex 精确命中且未落本地命令）本地秒回帮助，不排队、不调 AI。
  it("answers META_QUERY locally without calling playTurn", async () => {
    const { act, args } = useTestTurn();

    await act("怎么玩", [], { schedulerManaged: true });

    expect(playTurn).not.toHaveBeenCalled();
    const texts = args.addLog.mock.calls.flat(2).map(l => l && l.text).join("\n");
    expect(texts).toContain("玩法说明");
    expect(args.setCmdHistory).toHaveBeenCalled();
  });

  // 契约：parseLocalCommand 命中（help 是 lines 型）时走 applyResult 写日志即返，不进 AI 回合。
  it("short-circuits a lines local command through applyResult", async () => {
    const { act, args } = useTestTurn();

    await act("help", [], { schedulerManaged: true });

    expect(playTurn).not.toHaveBeenCalled();
    const texts = args.addLog.mock.calls.flat(2).map(l => l && l.text).join("\n");
    expect(texts).toContain("移动");
  });

  // 契约：LOOK 意图 + 房间在固定地图上 → cachedLook 结果直接写状态（时间+1、对话追加），不调 AI。
  it("applies a cachedLook result without calling playTurn", async () => {
    loadSquares({ "鱼定村": { day: 0, lookText: "石板街上人来人往。" } });
    const { act } = useTestTurn({ room: { name: "鱼定村", npcs: [], items: [] }, time: 6, convo: [] });

    await act("look", [], { schedulerManaged: true });

    expect(playTurn).not.toHaveBeenCalled();
    const state = gameStore.getState();
    expect(state.time).toBe(7);
    expect(state.convo.at(-1).role).toBe("assistant");
  });

  // 契约：whisper 模式全程走 talkToNarrator 旁路，不经过 captureUndo 与 playTurn。
  it("routes whisper input to talkToNarrator without a turn", async () => {
    const { act, args } = useTestTurn({}, { interactMode: "whisper" });

    await act("旁白在吗", [], { schedulerManaged: true });

    expect(args.talkToNarrator).toHaveBeenCalledWith("旁白在吗", expect.objectContaining({ turn: expect.anything() }));
    expect(playTurn).not.toHaveBeenCalled();
    expect(args.captureUndo).not.toHaveBeenCalled();
  });

  // 契约：私聊串行——talkBusyRef 占用时第二条只提示「稍候」，不再发话。
  it("blocks a second whisper while one is in flight", async () => {
    const { act, args } = useTestTurn({}, { interactMode: "whisper", talkBusyRef: { current: true } });

    await act("第二句", [], { schedulerManaged: true });

    expect(args.talkToNarrator).not.toHaveBeenCalled();
    const texts = args.addLog.mock.calls.flat(2).map(l => l && l.text).join("\n");
    expect(texts).toContain("稍候");
  });

  // 契约：intentRouter 命中（返回真）即接管输入，act 就此返回不调 playTurn；settle 回合跳过路由。
  it("lets the intent router claim non-settle input", async () => {
    const route = vi.fn(async () => true);
    const { act } = useTestTurn({}, { intentRouterRef: { current: route } });

    await act("先去做饭再回家", [], { schedulerManaged: true });

    expect(route).toHaveBeenCalledWith("先去做饭再回家", expect.anything());
    expect(playTurn).not.toHaveBeenCalled();
  });

  it("skips the intent router for settle turns", async () => {
    const route = vi.fn(async () => true);
    const { act } = useTestTurn({}, { intentRouterRef: { current: route } });

    await act("拜师", [], { schedulerManaged: true, settle: true });

    expect(route).not.toHaveBeenCalled();
    expect(playTurn).toHaveBeenCalledTimes(1);
  });

  // 契约：keepUndo 时不做撤销快照，普通动作则先 captureUndo 再进回合。
  it("captures undo unless keepUndo is set", async () => {
    const { act, args } = useTestTurn();

    await act("四处看看风景", [], { schedulerManaged: true });
    expect(args.captureUndo).toHaveBeenCalledTimes(1);

    args.captureUndo.mockClear();
    await act("四处看看风景", [], { schedulerManaged: true, keepUndo: true });
    expect(args.captureUndo).not.toHaveBeenCalled();
  });
});

describe("act 移动分支", () => {
  // 契约：forceLayer 移动 300ms 内连发会被节流直接返回（不写日志、不进回合）。
  it("throttles a repeated forced move", async () => {
    const { act, args } = useTestTurn();
    args.lastMoveRef.current = Date.now();

    await act("e", [], { schedulerManaged: true, forceLayer: "inner" });

    expect(playTurn).not.toHaveBeenCalled();
    expect(args.addLog).not.toHaveBeenCalled();
  });

  // 契约：内层箱庭移动是瞬时纯前端操作——命中内层出口就写状态早退，不进 loading 也不调 AI。
  it("resolves an inner-map move locally and returns early", async () => {
    const { act, args } = useTestTurn({
      room: { name: "鱼定村", npcs: [], items: [] },
      innerRoomName: "村口",
    }, { innerRoomName: "村口" });

    await act("n", [], { schedulerManaged: true });

    expect(playTurn).not.toHaveBeenCalled();
    expect(args.noteAction).toHaveBeenCalledWith("innerMove");
    expect(gameStore.getState().innerRoomName).toBe("老孙饭馆");
    expect(args.setLoading).toHaveBeenCalledWith(false);
  });

  // 契约：内层方向无去处时给「没有去处」提示早退，不把它当外层移动交给 AI。
  it("reports a blocked inner direction without calling playTurn", async () => {
    const { act, args } = useTestTurn({
      room: { name: "鱼定村", npcs: [], items: [] },
      innerRoomName: "村口",
    }, { innerRoomName: "村口" });

    await act("u", [], { schedulerManaged: true, forceLayer: "inner" });

    expect(playTurn).not.toHaveBeenCalled();
    const texts = args.addLog.mock.calls.flat(2).map(l => l && l.text).join("\n");
    expect(texts).toContain("没有去处");
  });
});

// #776 Review 实证修复：撤销点 deferred——空输出判败回合不吃掉上一格回滚点。
// 行为：动作 A 成功留点 → 空输出回合失败 → 槽里仍是 A 的点（撤销可回 A 之前）。
describe("撤销点 deferred：空输出回合不吃上一格回滚点", () => {
  // 贴 useUndo 控制器形态的 ref 背书包
  const mkUndoRef = () => {
    const ref = { current: null };
    const captureUndo = vi.fn(() => {
      const prev = ref.current;
      const snapshot = { marker: Math.random() };
      ref.current = snapshot;
      return {
        snapshot,
        discard: () => { if (ref.current === snapshot) ref.current = prev ?? null; },
      };
    });
    captureUndo.deferred = () => {
      const snapshot = { marker: Math.random() };
      let installed = false;
      return {
        snapshot,
        install: () => { if (!installed) { installed = true; ref.current = snapshot; } },
        discard: () => { if (!installed && ref.current === snapshot) ref.current = null; },
      };
    };
    return { ref, captureUndo };
  };

  it("动作 A 成功 install 进槽；空输出失败回合 discard——槽里仍是 A 的点", async () => {
    const { ref, captureUndo } = mkUndoRef();
    const { act } = useTestTurn({}, { captureUndo });

    // 动作 A：成功回合——撤销点 install 进槽
    playTurn.mockResolvedValueOnce({ ok: true, turn: { narrativeText: "成了" } });
    await act("四处看看风景", [], { schedulerManaged: true });
    const pointA = ref.current;
    expect(pointA).not.toBeNull();

    // 空输出回合：playTurn 判败——discard，槽里仍是 A 的点
    playTurn.mockResolvedValueOnce({ ok: false, error: new Error("天机空回") });
    await act("再做一件没写成的事", [], { schedulerManaged: true });
    expect(ref.current).toBe(pointA);
  });

  it("stale 回合同样 discard 不留点", async () => {
    const { ref, captureUndo } = mkUndoRef();
    const { act } = useTestTurn({}, { captureUndo });
    const prevPoint = { marker: "older" };
    ref.current = prevPoint;
    playTurn.mockResolvedValueOnce({ ok: false, stale: true });
    await act("过时一回也没用", [], { schedulerManaged: true });
    expect(ref.current).toBe(prevPoint);
  });
});

// #776 定夺：插话 duo 落账回合尾巴——在飞挂起、落定后落账、epoch 重查换档丢弃。
describe("插话落账回合尾巴", () => {
  const flushMicro = async (n = 8) => { for (let i = 0; i < n; i++) await Promise.resolve(); };

  it("回合在飞时 duo 账挂起——空输出回滚落定后照样落账 companionState", async () => {
    const { companionChatterTick } = await import("../../features/npc/companionChatter.js");
    const { act } = useTestTurn({}, {});
    // 第一回合成功，触发插话但 AI 悬挂
    let releaseChatter;
    companionChatterTick.mockImplementationOnce(() => new Promise((res) => { releaseChatter = res; }));
    playTurn.mockResolvedValueOnce({ ok: true, turn: { narrativeText: "成了", mvuCommands: [] } });
    await act("四处看看风景", [], { schedulerManaged: true });
    expect(companionChatterTick).toHaveBeenCalled();

    // 第二回合（空输出判败）在飞期间插话回来——duo 账不直落（在飞挂尾巴）
    playTurn.mockImplementationOnce(async () => {
      releaseChatter({
        duo: true,
        lines: [{ speaker: "甲", text: "嘿" }, { speaker: "乙", text: "哈" }],
        outcome: { bondDelta: 3 },
        speakers: ["甲", "乙"], keys: ["甲", "乙"],
      });
      await flushMicro();
      // 此刻本回合尚未结束——companionState 不得被插话改写
      expect((gameStore.getState().companionState?.bonds || undefined)).toBeUndefined();
      return { ok: false, error: new Error("天机空回") };
    });
    gameStore.setState({ companionState: { members: [{ name: "甲" }, { name: "乙" }] }, varTree: { 角色: {} } });
    await act("没写成的事", [], { schedulerManaged: true });
    await flushMicro();
    // 回合落定后尾巴冲刷——duo 账照落（bonds 或心账有写痕即证 applyDuoOutcome 跑过）
    // applyDuoOutcome 真跑：bondDelta>0 会写 bonds 或至少不抛——以 store 被写为准
    const cs = gameStore.getState().companionState;
    expect(JSON.stringify(cs)).not.toBe(JSON.stringify({ members: [{ name: "甲" }, { name: "乙" }] }));
  });

  it("挂起期间换档——插话丢弃不落账", async () => {
    const { companionChatterTick } = await import("../../features/npc/companionChatter.js");
    const { act } = useTestTurn({}, {});
    let releaseChatter;
    companionChatterTick.mockImplementationOnce(() => new Promise((res) => { releaseChatter = res; }));
    playTurn.mockResolvedValueOnce({ ok: true, turn: { narrativeText: "成了", mvuCommands: [] } });
    await act("四处看看风景", [], { schedulerManaged: true });

    playTurn.mockImplementationOnce(async () => {
      releaseChatter({
        duo: true, lines: [{ speaker: "甲", text: "嘿" }],
        outcome: { bondDelta: 3 }, speakers: ["甲", "乙"], keys: ["甲", "乙"],
      });
      await flushMicro();
      // 在飞期间换档（读档/开新档 = epoch 翻篇）
      initGameStore({
        flags: [], inv: [], questProgress: {}, convo: [],
        room: { name: "曲措乡", npcs: [], items: [] },
        char: { name: "行旅", special: { 气运: 5 } },
        varTree: { 角色: {}, 世界: {} }, time: 6,
        companionState: { members: [{ name: "甲" }, { name: "乙" }] },
      });
      return { ok: false, error: new Error("天机空回") };
    });
    gameStore.setState({ companionState: { members: [{ name: "甲" }, { name: "乙" }] }, varTree: { 角色: {} } });
    await act("没写成的事", [], { schedulerManaged: true });
    await flushMicro();
    // 换档后尾巴丢弃——新档 companionState 不被旧局插话污染
    expect(gameStore.getState().companionState).toEqual({ members: [{ name: "甲" }, { name: "乙" }] });
  });

  it("无回合在飞时 duo 账直落", async () => {
    const { companionChatterTick } = await import("../../features/npc/companionChatter.js");
    const { act } = useTestTurn({}, {});
    companionChatterTick.mockImplementationOnce(() => Promise.resolve({
      duo: true,
      lines: [{ speaker: "甲", text: "嘿" }],
      outcome: { bondDelta: 2 },
      speakers: ["甲", "乙"], keys: ["甲", "乙"],
    }));
    playTurn.mockResolvedValueOnce({ ok: true, turn: { narrativeText: "成了", mvuCommands: [] } });
    gameStore.setState({ companionState: { members: [{ name: "甲" }, { name: "乙" }] }, varTree: { 角色: {} } });
    await act("四处看看风景", [], { schedulerManaged: true });
    await flushMicro();
    const cs = gameStore.getState().companionState;
    expect(JSON.stringify(cs)).not.toBe(JSON.stringify({ members: [{ name: "甲" }, { name: "乙" }] }));
  });
});

describe("回合中途停止/抛错后 deferred 句柄必结：下一次 beat 撤销点照常装上", () => {
  const mkController = () => {
    let st = { flags: [] };
    const undoSnapshotRef = { current: null };
    const noop = () => {};
    const { captureUndo, rollbackOneStep } = createUndoController({
      undoSnapshotRef,
      buildCurrentSnapshot: () => st,
      applySnapshot: (snap) => { st = structuredClone(snap); },
      addLog: noop,
      setQueueCount: noop, autoTravelRef: { current: false }, queueTimerRef: { current: null },
      setDuelPending: noop, setDuelingNpc: noop, setActiveBuilding: noop,
      pendingTalksRef: { current: 0 }, changePendingTalks: noop, talkBusyRef: { current: false },
      setLoading: noop, waitTimerRef: { current: null }, setWaitSecs: noop, turnGenerationRef: { current: 0 },
    });
    const beat = async () => {
      const addLog = vi.fn();
      await narrateBeat({
        addLog, captureUndo, pureNarration: true,
        adjudicate: () => (st.flags.includes("beat") ? { changes: {} } : { changes: { beat: 1 } }),
        narrate: async () => ({ ok: true }),
        apply: () => { st = { ...st, flags: [...st.flags, "beat"] }; },
      });
      return addLog;
    };
    return { captureUndo, rollbackOneStep, beat, get: () => st };
  };

  it.each([
    ["playTurn 抛错", () => Promise.reject(new Error("boom"))],
    ["停止生成后 stale 返回", () => Promise.resolve({ ok: false, stale: true })],
    ["空输出判败", () => Promise.resolve({ ok: false, error: new Error("天机空回") })],
  ])("%s", async (_label, outcome) => {
    const c = mkController();
    const { act } = useTestTurn({}, { captureUndo: c.captureUndo });
    playTurn.mockImplementationOnce(outcome);
    await act("做一件没成的事", [], { schedulerManaged: true }).catch(() => {});
    const addLog = await c.beat();
    expect(addLog).not.toHaveBeenCalledWith([{ t: "sys", text: UNDO_CLEARED_TEXT }]);
    expect(c.rollbackOneStep()).toBe(true);
    expect(c.get().flags).toEqual([]);
  });

  it("beat 重裁抛错：句柄同样结掉，下一次 beat 照常可撤", async () => {
    const c = mkController();
    let calls = 0;
    await expect(narrateBeat({
      addLog: vi.fn(), captureUndo: c.captureUndo, pureNarration: true,
      adjudicate: () => { calls += 1; if (calls > 1) throw new Error("重裁炸了"); return { changes: { x: 1 } }; },
      narrate: async () => ({ ok: true }),
      apply: () => {},
    })).rejects.toThrow("重裁炸了");
    const addLog = await c.beat();
    expect(addLog).not.toHaveBeenCalledWith([{ t: "sys", text: UNDO_CLEARED_TEXT }]);
    expect(c.rollbackOneStep()).toBe(true);
  });
});
