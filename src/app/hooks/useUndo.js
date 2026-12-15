import { useCallback, useEffect, useMemo, useRef } from "react";
import { getTurnContext, PHASE, turnMonitor, withTurnContext } from "../../infra/turnMonitor.js";
import {
  clearNextReplaceAsUndo, gameActions, gameStore, getGameEpoch, getSessionEpoch, isGameEpochStale, isSessionEpochStale, markNextReplaceAsUndo,
} from "../../store/gameStore.js";
import { stampLogEntries } from "../../domain/rules/log/logTypes.js";
import { restoreDayMaterial, snapshotDayMaterial } from "./useNotes.js";
import { registerCrashRescue } from "../../store/crashRescue.js";

const undoOwners = new WeakMap();
const undoDayMaterials = new WeakMap();
// 撤销点 → 立下它的那句话（重来用）。只有玩家一句话走完整回合的撤销点才挂；
// 走路、买卖、落账卡这类没有「原话」，重来时如实说明、只许回滚。
const undoReplays = new WeakMap();
// 撤销点 → 捕获它时的会话代次。读档、新开局后旧会话的撤销点不许拿去做崩溃救援（Devin Review #1166）。
const undoSessions = new WeakMap();
const stampSession = (snapshot) => { if (snapshot) undoSessions.set(snapshot, getSessionEpoch()); return snapshot; };
export function rescueUndoSnapshot(snapshot) {
  if (!snapshot || !undoSessions.has(snapshot)) return null;
  return isSessionEpochStale(undoSessions.get(snapshot)) ? null : snapshot;
}

// 重来要原样再走一遍的命令：只收纯文字与平铺的开关（talk/forceAction/targetHint 之类），
// 带函数、对象或追加回话的（任务面板阶段句柄等）判不可重来，宁缺勿错。
const REPLAY_DROP_KEYS = new Set(["schedulerManaged", "turn", "keepUndo"]);
export function replayableCommand(rawCmd, extraReplies = [], opts = {}) {
  if (typeof rawCmd !== "string" || !rawCmd.trim()) return null;
  if (extraReplies?.length) return null;
  const kept = {};
  for (const [key, value] of Object.entries(opts || {})) {
    if (REPLAY_DROP_KEYS.has(key) || value === undefined || value === false || value === null) continue;
    if (!["string", "number", "boolean"].includes(typeof value)) return null;
    kept[key] = value;
  }
  return { kind: "reroll", raw: rawCmd, opts: kept, display: opts?.displayCmd || rawCmd.trim() };
}

export function createUndoController({
  undoSnapshotRef, buildCurrentSnapshot, applySnapshot, addLog,
  setQueueCount, autoTravelRef, queueTimerRef, clearCommandQueue = () => {},
  setDuelPending, setDuelingNpc, setActiveBuilding,
  pendingTalksRef, changePendingTalks, talkBusyRef, setLoading, waitTimerRef,
  setWaitSecs, turnGenerationRef, turnInvalidationListeners = new Set(), confirmRollback = () => true,
  confirmReroll = () => true,
}) {
  // 缺省走 gameActions（路线一）；测试可直接注入自己的 addLog。
  const writeLog = addLog || ((lines) => gameActions.setLog((p) => [...p, ...stampLogEntries(lines, gameStore.getState().time)]));
  const onTurnsInvalidated = (listener) => {
    if (typeof listener !== "function") return () => {};
    turnInvalidationListeners.add(listener);
    return () => turnInvalidationListeners.delete(listener);
  };
  // 撤销槽改写计数：deferred 句柄据此判断飞行期间是否有别的动作进出过槽。
  let slotRev = 0;
  // 未结的 deferred 句柄（在飞回合/beat）：其间当下状态可能是半截事务。
  // 整局已换（读档/回滚换档）的句柄不算在飞；停止生成只作废回合、预扣等写入仍在，照算在飞。
  const pendingHandles = new Map();
  const othersInFlight = (self) => [...pendingHandles].some(([h, epoch]) => h !== self && !isGameEpochStale(epoch))
    || Boolean(talkBusyRef?.current) || (pendingTalksRef?.current || 0) > 0;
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
  // 原话盖上所属会话：读档、新开局之后，旧会话的原话不许拿来重来（Devin Review #1131）
  const stampReplay = (replay) => (replay ? { ...replay, sessionEpoch: getSessionEpoch() } : null);
  const captureUndo = (turn = getTurnContext(), { replay: rawReplay = null } = {}) => {
    const replay = stampReplay(rawReplay);
    try {
      const prev = undoSnapshotRef.current;
      const snapshot = stampSession(structuredClone(buildCurrentSnapshot()));
      undoSnapshotRef.current = snapshot;
      slotRev += 1;
      if (undoSnapshotRef.current) {
        undoDayMaterials.set(undoSnapshotRef.current, snapshotDayMaterial());
        if (replay) undoReplays.set(undoSnapshotRef.current, replay);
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
            slotRev += 1;
            undoDayMaterials.delete(snapshot);
            undoOwners.delete(snapshot);
            undoReplays.delete(snapshot);
          }
        },
      };
    } catch { undoSnapshotRef.current = null; slotRev += 1; return null; }
  };
  // deferred 变体（F3 轮二 Review 实证）：快照内容仍在 AI 前捕，但只在落账成功一刻
  // install 进槽——叙事飞行期间槽里仍是上一格回滚点，此时按回滚正确撤销上一动作
  // （而不是空转吃掉撤销链）；失败/drop 时根本没进槽，discard 自然无需还原。
  // install({ isolate:true, pureNarration })：调用方保证此刻在本动作落账之前（narrateBeat），
  // 返回 "pre"/"fresh"/"cleared"。判定保守，判不清一律清槽（本步不可撤，不装错点）：
  // - 槽未被改写、捕点与落账时都无别的在飞事务 → 装 AI 前快照（F3 原口径）；
  // - 槽被别的动作改写过、仍无在飞事务、且叙事只调 AI 不写账（pureNarration）→
  //   改捕当下（落账前）快照，撤销只撤本动作落账，不吞飞行期间的其他动作；
  // - 其余（别的回合/beat 在飞=当下可能是半截状态；叙事本身是整回合已推进时辰）→ 清槽。
  const captureUndoDeferred = (turn = getTurnContext(), { replay: rawReplay = null } = {}) => {
    const replay = stampReplay(rawReplay);
    try {
      const snapshot = stampSession(structuredClone(buildCurrentSnapshot()));
      const dayMaterial = snapshot ? snapshotDayMaterial() : null;
      const revAtCapture = slotRev;
      let installed = false;
      const handle = {
        snapshot,
        // replayable:false——这一步就地结算、没走完整回合（路遇抉择、内层移动、本地命令），
        // 照原话再提交得不到同一个结算，撤销点照装、只是不挂原话（Devin Review #1131）。
        install: ({ isolate = false, pureNarration = false, replayable = true } = {}) => {
          pendingHandles.delete(handle);
          if (installed || !snapshot) return null;
          installed = true;
          let point = snapshot;
          let pointMaterial = dayMaterial;
          let mode = "pre";
          if (isolate) {
            const interleaved = slotRev !== revAtCapture;
            const unsafe = busyAtCapture || othersInFlight(handle);
            if (unsafe || (interleaved && !pureNarration)) mode = "cleared";
            else if (interleaved) mode = "fresh";
          }
          if (mode === "fresh") {
            try {
              point = stampSession(structuredClone(buildCurrentSnapshot()));
              pointMaterial = point ? snapshotDayMaterial() : null;
            } catch { mode = "cleared"; }
          }
          if (mode === "cleared") { point = null; pointMaterial = null; }
          undoSnapshotRef.current = point;
          slotRev += 1;
          if (!point) return mode;
          if (pointMaterial) undoDayMaterials.set(point, pointMaterial);
          if (replay && replayable) undoReplays.set(point, replay);
          if (turn) {
            undoOwners.set(point, turn.id);
            turnMonitor.add(turn, "app", "保存撤销点", { kind: "undo" });
          }
          return mode;
        },
        // 只撤在飞登记、不动槽：调用方 finally 兜底，任何退出路径都不留常驻句柄。
        release: () => { pendingHandles.delete(handle); },
        discard: () => {
          pendingHandles.delete(handle);
          // 未进槽则本就无痕；已进槽（落账已成功）不再丢弃——撤销权归玩家。
          if (!installed && undoSnapshotRef.current === snapshot) undoSnapshotRef.current = null;
        },
      };
      const busyAtCapture = othersInFlight(handle);
      pendingHandles.set(handle, getGameEpoch());
      return handle;
    } catch { return null; }
  };
  captureUndo.deferred = captureUndoDeferred;

  // 回滚与重来共用的还原段：换回撤销点、清掉排队与在飞的一切，写一行系统记录。
  const restoreSlot = (turn, snapshot, logText, phaseText) => {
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
    slotRev += 1;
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
    writeLog([{ t: "sys", text: logText }]);
    turnMonitor.add(turn, "app", "还原撤销点", { kind: "undo" });
    turnMonitor.transition(turn, PHASE.ROLLED_BACK, phaseText);
  };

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
    restoreSlot(turn, snapshot, "  ↩ 已回滚到上一步之前。", "已回滚到上一步之前");
    return true;
  };

  // 当前撤销点挂的原话；读档或新开局后旧会话的原话作废
  const currentReplay = () => {
    const snapshot = undoSnapshotRef.current;
    const replay = snapshot ? undoReplays.get(snapshot) : null;
    return replay && !isSessionEpochStale(replay.sessionEpoch) ? replay : null;
  };

  // 重来分两段（Devin Review #1131）：先在调度器外查原话、问确认，什么都不动；
  // 确认了才进回滚命令还原。这样取消或不可重来时不会清掉自动赶路的余程。
  const prepareReroll = () => {
    if (!undoSnapshotRef.current) {
      writeLog([{ t: "sys", text: "  没有可重来的上一步。" }]);
      return null;
    }
    const replay = currentReplay();
    if (!replay) {
      writeLog([{ t: "sys", text: "  上一步不是一句话走完的行动，没有原话可以重来；要撤销它请用回滚。" }]);
      return null;
    }
    return confirmReroll(replay) ? replay : null;
  };

  // 在回滚命令里执行：撤销点仍挂着刚才确认的那句原话才还原并交回它，由调用方在命令结束后重新提交；
  // 排队期间撤销点换了（比如自动赶路又走了一程），就不还原，免得重来的不是玩家确认的那一步。
  const rerollOneStep = (expected) => {
    const snapshot = undoSnapshotRef.current;
    const turn = getTurnContext() || turnMonitor.start("重来一步", {
      source: "button", commandId: "rollback",
    });
    turn.parentId = undoOwners.get(snapshot) ?? turn.parentId;
    const replay = currentReplay();
    if (!snapshot || !replay || (expected && replay !== expected)) {
      writeLog([{ t: "sys", text: "  上一步已经换了，这次没有重来。" }]);
      turnMonitor.finish(turn, "撤销点已变，未重来");
      return null;
    }
    restoreSlot(turn, snapshot, `  ↻ 已撤回上一步，照原话重来：${replay.display}`, "已撤回上一步，准备重来");
    return replay;
  };

  return { captureUndo, rollbackOneStep, prepareReroll, rerollOneStep, invalidateTurns, onTurnsInvalidated };
}

// 当前命令的回合轨迹（同步段读取）：给不能直连 infra 的 app 钩子用（如任务战前过场按停止收手）
export const currentTurnContext = () => getTurnContext();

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
  const confirmReroll = useCallback(
    (replay) => window.confirm(`撤掉上一步的结果，照原话「${replay?.display || ""}」再走一遍？`),
    [],
  );
  const { captureUndo, rollbackOneStep, prepareReroll, rerollOneStep, invalidateTurns, onTurnsInvalidated } = useMemo(
    () => createUndoController({
      ...deps, turnGenerationRef, turnInvalidationListeners: turnInvalidationListenersRef.current, confirmRollback, confirmReroll,
    }),
    [
      deps.undoSnapshotRef, deps.buildCurrentSnapshot, deps.applySnapshot,
      deps.setQueueCount, deps.autoTravelRef, deps.queueTimerRef,
      deps.clearCommandQueue,
      deps.setDuelPending, deps.setDuelingNpc, deps.pendingTalksRef,
      deps.setActiveBuilding,
      deps.changePendingTalks, deps.talkBusyRef, deps.setLoading, deps.waitTimerRef,
      deps.setWaitSecs, confirmRollback, confirmReroll,
    ],
  );
  // 崩溃救援：顶层出错页要能拿到「出错前一步」（撤销点）与「出错时进度」两份快照
  const { undoSnapshotRef, buildCurrentSnapshot } = deps;
  useEffect(() => {
    registerCrashRescue({ previous: () => rescueUndoSnapshot(undoSnapshotRef.current), current: () => buildCurrentSnapshot() });
  }, [undoSnapshotRef, buildCurrentSnapshot]);
  return { captureUndo, rollbackOneStep, prepareReroll, rerollOneStep, invalidateTurns, onTurnsInvalidated, turnGenerationRef };
}
