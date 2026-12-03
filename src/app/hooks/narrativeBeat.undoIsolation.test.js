import { describe, expect, it, vi } from "vitest";
import { narrateBeat } from "./narrativeBeat.js";
import { createTurnStaleCheck, createUndoController } from "./useUndo.js";

// 叙事飞行期撤销隔离：beat 落账进撤销槽时不得吞掉飞行期间的其他合法动作。
function harness() {
  let state = { money: 100, flags: [], log: [] };
  const undoSnapshotRef = { current: null };
  const turnGenerationRef = { current: 0 };
  const noop = () => {};
  const { captureUndo, rollbackOneStep } = createUndoController({
    undoSnapshotRef,
    buildCurrentSnapshot: () => state,
    applySnapshot: (snap) => { state = structuredClone(snap); },
    addLog: noop,
    setQueueCount: noop, autoTravelRef: { current: false }, queueTimerRef: { current: null },
    setDuelPending: noop, setDuelingNpc: noop, setActiveBuilding: noop,
    pendingTalksRef: { current: 0 }, changePendingTalks: noop, talkBusyRef: { current: false },
    setLoading: noop, waitTimerRef: { current: null }, setWaitSecs: noop, turnGenerationRef,
  });
  const get = () => state;
  // 飞行期间的另一合法动作：自捕撤销点再落账（同商店买卖/送礼等按钮路）
  const otherAction = (flag, cost) => {
    captureUndo();
    state = { ...state, money: state.money - cost, flags: [...state.flags, flag] };
  };
  // 一个挂起的 beat：叙事写正文后等放行，成功则按最新状态落账
  const startBeat = (flag, { reward = 10, outcome = { ok: true }, isStale } = {}) => {
    let release;
    const gate = new Promise((res) => { release = res; });
    const addLog = vi.fn();
    const done = narrateBeat({
      addLog,
      captureUndo,
      adjudicate: () => (state.flags.includes(flag) ? { changes: {} } : { changes: { [flag]: 1 } }),
      narrate: async () => {
        state = { ...state, log: [...state.log, `${flag}正文`] };
        const r = await gate;
        if (isStale?.()) return { drop: true };
        return r;
      },
      failText: "失败",
      notYetText: "未到",
      apply: () => { state = { ...state, money: state.money + reward, flags: [...state.flags, flag] }; },
    });
    return { done, release: (r = outcome) => release(r), addLog };
  };
  return { get, captureUndo, rollbackOneStep, otherAction, startBeat, undoSnapshotRef, turnGenerationRef };
}

describe("narrateBeat 撤销隔离", () => {
  it("无并发：撤销点仍捕在叙事前，撤销后正文与落账同回行动前（F3 不变）", async () => {
    const h = harness();
    const b = h.startBeat("beat");
    b.release();
    await b.done;
    expect(h.get()).toMatchObject({ money: 110, flags: ["beat"], log: ["beat正文"] });
    expect(h.rollbackOneStep()).toBe(true);
    expect(h.get()).toEqual({ money: 100, flags: [], log: [] });
  });

  it("飞行期并发动作：撤销 beat 只撤 beat 的落账，不吞并发动作", async () => {
    const h = harness();
    const b = h.startBeat("beat");
    h.otherAction("A", 30);
    b.release();
    await b.done;
    expect(h.get()).toMatchObject({ money: 80, flags: ["A", "beat"] });
    expect(h.rollbackOneStep()).toBe(true);
    expect(h.get().flags).toEqual(["A"]);
    expect(h.get().money).toBe(70);
  });

  it("多 beat 交错：后落账的 beat 撤销只撤自己，先落账的 beat 不受牵连", async () => {
    const h = harness();
    const b1 = h.startBeat("b1", { reward: 10 });
    const b2 = h.startBeat("b2", { reward: 5 });
    b2.release();
    await b2.done;
    b1.release();
    await b1.done;
    expect(h.get().flags).toEqual(["b2", "b1"]);
    expect(h.rollbackOneStep()).toBe(true);
    expect(h.get().flags).toEqual(["b2"]);
    expect(h.get().money).toBe(105);
  });

  it("beat 失败：零落账，槽里仍是并发动作自己的撤销点，撤销只撤并发动作", async () => {
    const h = harness();
    const b = h.startBeat("beat", { outcome: { ok: false } });
    h.otherAction("A", 30);
    const slotA = h.undoSnapshotRef.current;
    b.release();
    await b.done;
    expect(b.addLog).toHaveBeenCalledWith([{ t: "sys", text: "失败" }]);
    expect(h.undoSnapshotRef.current).toBe(slotA);
    expect(h.get()).toMatchObject({ money: 70, flags: ["A"] });
    expect(h.rollbackOneStep()).toBe(true);
    expect(h.get()).toMatchObject({ money: 100, flags: [] });
  });

  it("空正文 narrated:false：零落账，上一格撤销点原样保留", async () => {
    const h = harness();
    h.otherAction("prev", 0);
    const prev = h.undoSnapshotRef.current;
    const b = h.startBeat("beat", { outcome: { ok: true, narrated: false } });
    b.release();
    await b.done;
    expect(h.undoSnapshotRef.current).toBe(prev);
    expect(h.get().flags).toEqual(["prev"]);
  });

  it("换档/isStale：飞行中回滚后 beat 整条丢弃，零落账、不写提示、不留撤销点", async () => {
    const h = harness();
    const isStale = createTurnStaleCheck(h.turnGenerationRef);
    h.otherAction("A", 30);
    const b = h.startBeat("beat", { isStale });
    expect(h.rollbackOneStep()).toBe(true);
    b.release();
    await b.done;
    expect(b.addLog).not.toHaveBeenCalled();
    expect(h.get()).toEqual({ money: 100, flags: [], log: [] });
    expect(h.undoSnapshotRef.current).toBeNull();
  });

  it("重裁落空：飞行期间另一路已落同账，beat 零落账，槽留给那一路", async () => {
    const h = harness();
    const b = h.startBeat("beat");
    h.otherAction("beat", 0);
    const slot = h.undoSnapshotRef.current;
    b.release();
    await b.done;
    expect(b.addLog).toHaveBeenCalledWith([{ t: "sys", text: "未到" }]);
    expect(h.undoSnapshotRef.current).toBe(slot);
  });
});
