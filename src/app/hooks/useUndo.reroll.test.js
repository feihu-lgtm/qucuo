import { describe, expect, it, vi } from "vitest";
import { bindTurnRuntime } from "../../features/turnRuntime.js";
import { createUndoController, replayableCommand } from "./useUndo.js";
import { getTurnContext, PHASE, turnMonitor, withTurnContext } from "../../infra/turnMonitor.js";
bindTurnRuntime({ getTurnContext, PHASE, turnMonitor, withTurnContext });

function makeController(overrides = {}) {
  const undoSnapshotRef = { current: null };
  const applySnapshot = vi.fn();
  const addLog = vi.fn();
  let state = { hp: 10 };
  const controller = createUndoController({
    undoSnapshotRef,
    buildCurrentSnapshot: () => ({ ...state }),
    applySnapshot,
    addLog,
    setQueueCount: vi.fn(),
    clearCommandQueue: vi.fn(),
    autoTravelRef: { current: false },
    queueTimerRef: { current: null },
    setDuelPending: vi.fn(),
    setDuelingNpc: vi.fn(),
    setActiveBuilding: vi.fn(),
    pendingTalksRef: { current: 0 },
    changePendingTalks: vi.fn(),
    talkBusyRef: { current: false },
    setLoading: vi.fn(),
    waitTimerRef: { current: null },
    setWaitSecs: vi.fn(),
    turnGenerationRef: { current: 0 },
    ...overrides,
  });
  return { controller, undoSnapshotRef, applySnapshot, addLog, setState: (next) => { state = next; } };
}

describe("replayableCommand", () => {
  it("只收一句话与平铺开关，去掉调度内部字段", () => {
    expect(replayableCommand("去茶馆喝茶", [], { talk: true, schedulerManaged: true, targetHint: "苏唐" }))
      .toEqual({ kind: "reroll", raw: "去茶馆喝茶", opts: { talk: true, targetHint: "苏唐" }, display: "去茶馆喝茶" });
  });

  it("带函数句柄、追加回话或空话的不可重来", () => {
    expect(replayableCommand("交付", [], { questPanelStage: { isCurrent: () => true } })).toBeNull();
    expect(replayableCommand("说", ["接一句"], {})).toBeNull();
    expect(replayableCommand("   ", [], {})).toBeNull();
    expect(replayableCommand({ type: "effectReceipt" }, [], {})).toBeNull();
  });
});

describe("rerollOneStep", () => {
  it("撤销点挂着原话时：确认后回滚并交回原话", () => {
    const confirmReroll = vi.fn(() => true);
    const { controller, undoSnapshotRef, applySnapshot, addLog } = makeController({ confirmReroll });
    const replay = replayableCommand("拔剑", [], { forceAction: true });
    const handle = controller.captureUndo.deferred(null, { replay });
    handle.install();
    const snapshot = undoSnapshotRef.current;
    expect(snapshot).toEqual({ hp: 10 });

    expect(controller.rerollOneStep()).toEqual(replay);
    expect(confirmReroll).toHaveBeenCalledWith(replay);
    expect(applySnapshot).toHaveBeenCalledWith(snapshot);
    expect(undoSnapshotRef.current).toBeNull();
    expect(addLog.mock.calls.at(-1)[0][0].text).toContain("照原话重来：拔剑");
  });

  it("上一步没有原话时不回滚，只说明", () => {
    const { controller, undoSnapshotRef, applySnapshot, addLog } = makeController();
    controller.captureUndo(null);
    const snapshot = undoSnapshotRef.current;
    expect(controller.rerollOneStep()).toBeNull();
    expect(applySnapshot).not.toHaveBeenCalled();
    expect(undoSnapshotRef.current).toBe(snapshot);
    expect(addLog.mock.calls.at(-1)[0][0].text).toContain("要撤销它请用回滚");
  });

  it("没有撤销点或取消确认时什么都不动", () => {
    const empty = makeController();
    expect(empty.controller.rerollOneStep()).toBeNull();
    expect(empty.addLog.mock.calls.at(-1)[0][0].text).toContain("没有可重来的上一步");

    const cancelled = makeController({ confirmReroll: () => false });
    cancelled.controller.captureUndo(null, { replay: replayableCommand("拔剑") });
    expect(cancelled.controller.rerollOneStep()).toBeNull();
    expect(cancelled.applySnapshot).not.toHaveBeenCalled();
  });

  it("被清槽的撤销点不留原话：回合中途有别的事务时重来退回说明", () => {
    const { controller } = makeController();
    const replay = replayableCommand("拔剑");
    const first = controller.captureUndo.deferred(null, { replay });
    const other = controller.captureUndo.deferred(null);
    expect(first.install({ isolate: true })).toBe("cleared");
    other.release();
    expect(controller.rerollOneStep()).toBeNull();
  });

  it("回滚照旧可用，并且回滚后不能再重来同一步", () => {
    const { controller, applySnapshot } = makeController();
    controller.captureUndo(null, { replay: replayableCommand("拔剑") });
    expect(controller.rollbackOneStep()).toBe(true);
    expect(applySnapshot).toHaveBeenCalledTimes(1);
    expect(controller.rerollOneStep()).toBeNull();
  });
});
