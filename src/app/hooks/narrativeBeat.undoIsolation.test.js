import { describe, expect, it, vi } from "vitest";
import { narrateBeat, UNDO_CLEARED_TEXT } from "./narrativeBeat.js";
import { createTurnStaleCheck, createUndoController } from "./useUndo.js";
import { markGameReplaced } from "../../store/gameStore.js";

// 叙事飞行期撤销隔离：beat 落账进撤销槽时不得吞掉飞行期间的其他合法动作。
function harness() {
  let state = { money: 100, flags: [], log: [], items: 3, hour: 0 };
  const undoSnapshotRef = { current: null };
  const turnGenerationRef = { current: 0 };
  const noop = () => {};
  const { captureUndo, rollbackOneStep, invalidateTurns } = createUndoController({
    undoSnapshotRef,
    buildCurrentSnapshot: () => state,
    applySnapshot: (snap) => { state = structuredClone(snap); markGameReplaced(); },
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
  // wholeRound：叙事本身是整回合 act（任务/小贩/黑市）——飞行中已推进时辰
  const startBeat = (flag, { reward = 10, outcome = { ok: true }, isStale, wholeRound = false } = {}) => {
    let release;
    const gate = new Promise((res) => { release = res; });
    const addLog = vi.fn();
    const done = narrateBeat({
      addLog,
      captureUndo,
      pureNarration: !wholeRound,
      adjudicate: () => (state.flags.includes(flag) ? { changes: {} } : { changes: { [flag]: 1 } }),
      narrate: async () => {
        state = { ...state, log: [...state.log, `${flag}正文`], hour: state.hour + (wholeRound ? 1 : 0) };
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
  // 另一回合在飞：deferred 捕点后先预扣物品，叙事落空时只把物品退回（同 playTurn 空回滚）
  const startTurn = () => {
    const handle = captureUndo.deferred();
    state = { ...state, items: state.items - 1 };
    return { failBack: () => { state = { ...state, items: state.items + 1 }; handle.discard(); } };
  };
  return { get, captureUndo, startTurn, invalidateTurns, rollbackOneStep, otherAction, startBeat, undoSnapshotRef, turnGenerationRef };
}

describe("narrateBeat 撤销隔离", () => {
  it("无并发：撤销点仍捕在叙事前，撤销后正文与落账同回行动前（F3 不变）", async () => {
    const h = harness();
    const b = h.startBeat("beat");
    b.release();
    await b.done;
    expect(h.get()).toMatchObject({ money: 110, flags: ["beat"], log: ["beat正文"] });
    expect(h.rollbackOneStep()).toBe(true);
    expect(h.get()).toMatchObject({ money: 100, flags: [], log: [] });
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
    expect(b2.addLog).toHaveBeenCalledWith([{ t: "sys", text: UNDO_CLEARED_TEXT }]);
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
    expect(h.get()).toMatchObject({ money: 100, flags: [], log: [] });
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

  it("另一回合飞行中金蛋落账→那回合空回滚：不可单独撤销，撤销不重复扣物品", async () => {
    const h = harness();
    const turn = h.startTurn();
    const egg = h.startBeat("egg");
    egg.release();
    await egg.done;
    turn.failBack();
    expect(egg.addLog).toHaveBeenCalledWith([{ t: "sys", text: UNDO_CLEARED_TEXT }]);
    expect(h.undoSnapshotRef.current).toBeNull();
    expect(h.rollbackOneStep()).toBe(false);
    expect(h.get()).toMatchObject({ items: 3, flags: ["egg"] });
  });

  it("金蛋飞行中另一回合开跑并空回滚：同样清槽，物品数不变", async () => {
    const h = harness();
    const egg = h.startBeat("egg");
    const turn = h.startTurn();
    h.otherAction("A", 30);
    egg.release();
    await egg.done;
    turn.failBack();
    expect(h.rollbackOneStep()).toBe(false);
    expect(h.get()).toMatchObject({ items: 3, flags: ["A", "egg"] });
  });

  it("整回合 act 型 beat 冲突：清槽并提示，撤销不只撤半截（时辰与落账都留）", async () => {
    const h = harness();
    const b = h.startBeat("quest", { wholeRound: true });
    h.otherAction("A", 30);
    b.release();
    await b.done;
    expect(b.addLog).toHaveBeenCalledWith([{ t: "sys", text: UNDO_CLEARED_TEXT }]);
    expect(h.rollbackOneStep()).toBe(false);
    expect(h.get()).toMatchObject({ flags: ["A", "quest"], hour: 1, money: 80 });
  });

  it("整回合 act 型 beat 无冲突：仍按 F3 撤回行动前（时辰、正文、落账同回）", async () => {
    const h = harness();
    const b = h.startBeat("quest", { wholeRound: true });
    b.release();
    await b.done;
    expect(b.addLog).not.toHaveBeenCalled();
    expect(h.rollbackOneStep()).toBe(true);
    expect(h.get()).toMatchObject({ flags: [], hour: 0, log: [], money: 100 });
  });

  it("叙事抛错：句柄释放，不留在飞登记，后续 beat 照常可撤", async () => {
    const h = harness();
    await expect(narrateBeat({
      addLog: vi.fn(), captureUndo: h.captureUndo, pureNarration: true,
      adjudicate: () => ({ changes: { x: 1 } }),
      narrate: async () => { throw new Error("boom"); },
      apply: () => {},
    })).rejects.toThrow("boom");
    const b = h.startBeat("beat");
    b.release();
    await b.done;
    expect(b.addLog).not.toHaveBeenCalled();
    expect(h.rollbackOneStep()).toBe(true);
  });

  it("回滚换档后旧档在飞 beat 不算在飞：新 beat 照常可撤", async () => {
    const h = harness();
    h.otherAction("A", 30);
    const stale = h.startBeat("old", { isStale: createTurnStaleCheck(h.turnGenerationRef) });
    expect(h.rollbackOneStep()).toBe(true);
    const b = h.startBeat("beat");
    b.release();
    await b.done;
    expect(b.addLog).not.toHaveBeenCalled();
    expect(h.rollbackOneStep()).toBe(true);
    expect(h.get().flags).toEqual([]);
    stale.release();
    await stale.done;
    expect(h.get().flags).toEqual([]);
  });

  it("停止生成后回合预扣仍在：金蛋落账照算在飞并清槽，撤销不回吐那份预扣", async () => {
    const h = harness();
    const egg = h.startBeat("egg");
    h.startTurn();
    h.invalidateTurns();
    egg.release();
    await egg.done;
    expect(egg.addLog).toHaveBeenCalledWith([{ t: "sys", text: UNDO_CLEARED_TEXT }]);
    expect(h.rollbackOneStep()).toBe(false);
    expect(h.get()).toMatchObject({ items: 2, flags: ["egg"] });
  });
});
