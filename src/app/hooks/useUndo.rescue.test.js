import { describe, expect, it } from "vitest";
import { createUndoController, rescueUndoSnapshot } from "./useUndo.js";
import { markGameReplaced } from "../../store/gameStore.js";

// 崩溃救援只认本会话的撤销点：游戏里读了另一个槽位（会话代次前进）之后，旧档的撤销点作废（Devin Review #1166）。
const deps = () => {
  const undoSnapshotRef = { current: null };
  let n = 0;
  const controller = createUndoController({
    undoSnapshotRef, buildCurrentSnapshot: () => ({ char: { name: `档${n += 1}` } }), applySnapshot: () => {},
    addLog: () => {}, setQueueCount: () => {}, autoTravelRef: { current: false }, queueTimerRef: { current: null },
    setDuelPending: () => {}, setDuelingNpc: () => {}, setActiveBuilding: () => {},
    pendingTalksRef: { current: 0 }, changePendingTalks: () => {}, talkBusyRef: { current: false },
    setLoading: () => {}, waitTimerRef: { current: null }, setWaitSecs: () => {}, turnGenerationRef: { current: 0 },
  });
  return { controller, undoSnapshotRef };
};

describe("崩溃救援取撤销点", () => {
  it("本会话的撤销点可用", () => {
    const { controller, undoSnapshotRef } = deps();
    controller.captureUndo(null);
    expect(rescueUndoSnapshot(undoSnapshotRef.current)).toBe(undoSnapshotRef.current);
  });
  it("换档（会话代次前进）后旧撤销点作废", () => {
    const { controller, undoSnapshotRef } = deps();
    controller.captureUndo(null);
    markGameReplaced();
    expect(rescueUndoSnapshot(undoSnapshotRef.current)).toBeNull();
  });
  it("延迟撤销点同样盖会话", () => {
    const { controller, undoSnapshotRef } = deps();
    const handle = controller.captureUndo.deferred(null);
    handle.install();
    expect(rescueUndoSnapshot(undoSnapshotRef.current)).toBe(undoSnapshotRef.current);
    markGameReplaced();
    expect(rescueUndoSnapshot(undoSnapshotRef.current)).toBeNull();
  });
  it("来路不明的快照不认", () => {
    expect(rescueUndoSnapshot({ char: {} })).toBeNull();
    expect(rescueUndoSnapshot(null)).toBeNull();
  });
});
