import { useCallback, useMemo, useRef } from "react";
import { getTurnContext, PHASE, turnMonitor, withTurnContext } from "../../infra/turnMonitor.js";
import { clearNextReplaceAsUndo, gameActions, gameStore, markNextReplaceAsUndo } from "../../store/gameStore.js";
import { stampLogEntries } from "../../domain/rules/log/logTypes.js";
import { restoreDayMaterial, snapshotDayMaterial } from "./useNotes.js";

const undoOwners = new WeakMap();
const undoDayMaterials = new WeakMap();

export function createUndoController({
  undoSnapshotRef, buildCurrentSnapshot, applySnapshot, addLog,
  setQueueCount, autoTravelRef, queueTimerRef, clearCommandQueue = () => {},
  setDuelPending, setDuelingNpc, setActiveBuilding,
  pendingTalksRef, changePendingTalks, talkBusyRef, setLoading, waitTimerRef,
  setWaitSecs, turnGenerationRef, turnInvalidationListeners = new Set(), confirmRollback = () => true,
}) {
  // 缺省走 gameActions（路线一）；测试可直接注入自己的 addLog。
  const writeLog = addLog || ((lines) => gameActions.setLog((p) => [...p, ...stampLogEntries(lines, gameStore.getState().time)]));
  const onTurnsInvalidated = (listener) => {
    if (typeof listener !== "function") return () => {};
    turnInvalidationListeners.add(listener);
    return () => turnInvalidationListeners.delete(listener);
  };
  const invalidateTurns = () => {
    turnGenerationRef.current += 1;
    const listeners = [...turnInvalidationListeners];
    turnInvalidationListeners.clear();
    for (const listener of listeners) {
      try { listener(); } catch {}
    }
  };
  // 返回 discard 句柄（F3 撤销点改造）：叙事先行通道在 AI 前捕点，
  // 失败/drop/重裁落空时丢弃——上一个回滚点原样保留，失败不留撤销点。
  // 句柄按快照身份判等：期间若有别的动作自捕新点，discard 空转不误伤。
  const captureUndo = (turn = getTurnContext()) => {
    try {
      const prev = undoSnapshotRef.current;
      const snapshot = structuredClone(buildCurrentSnapshot());
      undoSnapshotRef.current = snapshot;
      if (undoSnapshotRef.current) {
        undoDayMaterials.set(undoSnapshotRef.current, snapshotDayMaterial());
      }
      if (turn && undoSnapshotRef.current) {
        undoOwners.set(undoSnapshotRef.current, turn.id);
        turnMonitor.add(turn, "app", "保存撤销点", { kind: "undo" });
      }
      return {
        snapshot,
        discard: () => {
          if (undoSnapshotRef.current === snapshot) {
            undoSnapshotRef.current = prev ?? null;
            undoDayMaterials.delete(snapshot);
            undoOwners.delete(snapshot);
          }
        },
      };
    } catch { undoSnapshotRef.current = null; return null; }
  };
  // deferred 变体（F3 轮二 Review 实证）：快照内容仍在 AI 前捕，但只在落账成功一刻
  // install 进槽——叙事飞行期间槽里仍是上一格回滚点，此时按回滚正确撤销上一动作
  // （而不是空转吃掉撤销链）；失败/drop 时根本没进槽，discard 自然无需还原。
  const captureUndoDeferred = (turn = getTurnContext()) => {
    try {
      const snapshot = structuredClone(buildCurrentSnapshot());
      const dayMaterial = snapshot ? snapshotDayMaterial() : null;
      let installed = false;
      return {
        snapshot,
        install: () => {
          if (installed || !snapshot) return;
          installed = true;
          undoSnapshotRef.current = snapshot;
          if (dayMaterial) undoDayMaterials.set(snapshot, dayMaterial);
          if (turn) {
            undoOwners.set(snapshot, turn.id);
            turnMonitor.add(turn, "app", "保存撤销点", { kind: "undo" });
          }
        },
        discard: () => {
          // 未进槽则本就无痕；已进槽（落账已成功）不再丢弃——撤销权归玩家。
          if (!installed && undoSnapshotRef.current === snapshot) undoSnapshotRef.current = null;
        },
      };
    } catch { return null; }
  };
  captureUndo.deferred = captureUndoDeferred;

  const rollbackOneStep = () => {
    const snapshot = undoSnapshotRef.current;
    const turn = getTurnContext() || turnMonitor.start("回滚一步", {
      source: "button", commandId: "rollback",
    });
    turn.parentId = undoOwners.get(snapshot) ?? turn.parentId;
    if (!snapshot) {
      writeLog([{ t: "sys", text: "  没有可回滚的上一步。" }]);
      turnMonitor.finish(turn, "没有可回滚的上一步");
      return false;
    }
    if (!confirmRollback()) {
      turnMonitor.transition(turn, PHASE.DISCARDED, "取消回滚");
      return false;
    }
    invalidateTurns();
    markNextReplaceAsUndo();
    try {
      withTurnContext(turn, () => applySnapshot(snapshot));
    } catch (error) {
      turnMonitor.transition(turn, PHASE.ERROR, String(error));
      throw error;
    } finally {
      clearNextReplaceAsUndo();
    }
    if (undoDayMaterials.has(snapshot)) restoreDayMaterial(undoDayMaterials.get(snapshot));
    undoSnapshotRef.current = null;
    setActiveBuilding(null);
    clearCommandQueue();
    setQueueCount(0);
    autoTravelRef.current = false;
    if (queueTimerRef.current != null) clearTimeout(queueTimerRef.current);
    queueTimerRef.current = null;
    setDuelPending(null);
    setDuelingNpc(null);
    changePendingTalks(-pendingTalksRef.current);
    talkBusyRef.current = false;
    if (waitTimerRef.current) clearInterval(waitTimerRef.current);
    waitTimerRef.current = null;
    setWaitSecs(0);
    setLoading(false);
    writeLog([{ t: "sys", text: "  ↩ 已回滚到上一步之前。" }]);
    turnMonitor.add(turn, "app", "还原撤销点", { kind: "undo" });
    turnMonitor.transition(turn, PHASE.ROLLED_BACK, "已回滚到上一步之前");
    return true;
  };

  return { captureUndo, rollbackOneStep, invalidateTurns, onTurnsInvalidated };
}

export function createTurnStaleCheck(turnGenerationRef) {
  const generation = turnGenerationRef.current;
  return () => turnGenerationRef.current !== generation;
}

export function useUndo(deps) {
  const turnGenerationRef = useRef(0);
  const turnInvalidationListenersRef = useRef(new Set());
  const confirmRollback = useCallback(
    () => window.confirm("回滚到上一步行动之前？当前这步的结果会被撤销。"),
    [],
  );
  const { captureUndo, rollbackOneStep, invalidateTurns, onTurnsInvalidated } = useMemo(
    () => createUndoController({
      ...deps, turnGenerationRef, turnInvalidationListeners: turnInvalidationListenersRef.current, confirmRollback,
    }),
    [
      deps.undoSnapshotRef, deps.buildCurrentSnapshot, deps.applySnapshot,
      deps.setQueueCount, deps.autoTravelRef, deps.queueTimerRef,
      deps.clearCommandQueue,
      deps.setDuelPending, deps.setDuelingNpc, deps.pendingTalksRef,
      deps.setActiveBuilding,
      deps.changePendingTalks, deps.talkBusyRef, deps.setLoading, deps.waitTimerRef,
      deps.setWaitSecs, confirmRollback,
    ],
  );
  return { captureUndo, rollbackOneStep, invalidateTurns, onTurnsInvalidated, turnGenerationRef };
}
