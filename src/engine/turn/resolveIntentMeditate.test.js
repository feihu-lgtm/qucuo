import { describe, expect, it, vi } from "vitest";
import { resolveIntent } from "./resolveIntent.js";
import { turnMonitor } from "../../infra/turnMonitor.js";

describe("resolveIntent：敲「打坐」", () => {
  it("本地结算、不往下走 AI 回合，并在起居注记一笔 meditate", async () => {
    const state = { char: { hp: [10, 100], neigong: 10, special: { 体魄: 5 } }, skills: [], time: 6, convo: [], varTree: {} };
    const applyLocal = vi.fn();
    const noteAction = vi.fn();
    const noop = () => {};
    const out = await resolveIntent("打坐", {
      opts: {}, extraReplies: [], interactMode: "action", apiCfg: {}, gm: false, _trace: turnMonitor.start("打坐", { raw: "打坐", source: "command", commandId: "actRouter" }),
      state: { ...state, room: { name: "熊猫谷" }, inv: [], questProgress: {}, flags: {} },
      refs: { intentRouterRef: { current: null } },
      io: {
        addLog: noop, setInput: noop, setCmdHistory: noop, setHistIdx: noop, setLoading: noop, setWaitSecs: noop,
        waitTimerRef: { current: null }, setInv: noop, setRoom: noop, noteAction, getGameState: () => state,
        gameActions: {}, applyLocal, stopAutoTravel: noop, showOuterNoExitNotice: noop,
        resolveInnerBlockedSummary: noop, prerunSquares: noop, traceStep: noop, lookInBackground: noop,
        startRoadResolution: noop,
      },
    });
    expect(out).toEqual({ proceed: false });
    expect(applyLocal).toHaveBeenCalledTimes(1);
    const [result, kind] = applyLocal.mock.calls[0];
    expect(kind).toBe("meditate");
    expect(result.changes.char.hp).toEqual([25, 100]);
    expect(result.changes.time).toBeUndefined();
    expect(noteAction).toHaveBeenCalledWith("meditate");
  });
});
