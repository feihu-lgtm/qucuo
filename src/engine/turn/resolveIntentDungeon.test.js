// 地宫共屏自由叙事（opts.dungeonScene）：人在地宫房间里，回合意图层不接外城本地命令、外城看房、大地图移动，
// 只带 forcedEvent 放行进 AI 回合（PR #925 Review：地宫内 look / 方向串台外城）。
import { describe, expect, it, vi } from "vitest";
import { resolveIntent } from "./resolveIntent.js";
import { turnMonitor } from "../../infra/turnMonitor.js";

function envFor(cmd, opts) {
  const state = { char: { hp: [10, 100], neigong: 10, special: { 体魄: 5 } }, skills: [], time: 6, convo: [], varTree: {} };
  const noop = () => {};
  const io = {
    addLog: noop, setInput: noop, setCmdHistory: noop, setHistIdx: noop, setLoading: noop, setWaitSecs: noop,
    waitTimerRef: { current: null }, setInv: noop, setRoom: vi.fn(), noteAction: noop, getGameState: () => ({ ...state, room: { name: "熊猫谷", npcs: [] } }),
    gameActions: {}, applyLocal: vi.fn(), stopAutoTravel: noop, showOuterNoExitNotice: noop,
    resolveInnerBlockedSummary: noop, prerunSquares: noop, traceStep: noop, lookInBackground: vi.fn(),
    startRoadResolution: noop,
  };
  return {
    io,
    env: {
      opts, extraReplies: [], interactMode: "action", apiCfg: {}, gm: false,
      _trace: turnMonitor.start(cmd, { raw: cmd, source: "command", commandId: "actRouter" }),
      state: { ...state, room: { name: "熊猫谷", npcs: [] }, inv: [], questProgress: {}, flags: {} },
      refs: { intentRouterRef: { current: null } },
      io,
    },
  };
}
const DUNGEON = { dungeonScene: true, forcedEvent: "玩家此刻身在地宫「白塔地宫」内层的「入口」" };

describe("resolveIntent：地宫自由叙事不串台外城", () => {
  it("外城本地命令（打坐）不在地宫里本地结算，放行进 AI 回合", async () => {
    const outer = envFor("打坐", {});
    expect(await resolveIntent("打坐", outer.env)).toEqual({ proceed: false });
    const inDungeon = envFor("打坐", DUNGEON);
    const out = await resolveIntent("打坐", inDungeon.env);
    expect(out.proceed).toBe(true);
    expect(inDungeon.io.applyLocal).not.toHaveBeenCalled();
  });
  it("look 不走外城后台看房", async () => {
    const d = envFor("look", DUNGEON);
    await resolveIntent("look", d.env);
    expect(d.io.lookInBackground).not.toHaveBeenCalled();
  });
  it("方向词不走外城大地图移动", async () => {
    const d = envFor("n", DUNGEON);
    const out = await resolveIntent("n", d.env);
    expect(d.io.setRoom).not.toHaveBeenCalled();
    expect(out.proceed).toBe(true);
  });
});
