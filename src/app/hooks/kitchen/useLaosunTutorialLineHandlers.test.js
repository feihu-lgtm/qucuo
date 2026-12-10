// @vitest-environment jsdom
// 起灶统一 W3-5（QZ-6.4）老孙教学线处理器：拜灶/搁下落账、订阅推进幂等、叙事在落账之后且过纪元守卫。
import { afterEach, describe, expect, it, vi } from "vitest";
import { laosunTutorialBeatLines } from "../../../domain/rules/prompt/calls/laosunTutorialCalls.js";
import { LAOSUN, readLaosunTutorial } from "../../../domain/rules/kitchen/laosunTutorial.js";
import {
  createLaosunTutorialLineHandlers, laosunTutorialAcceptResult, laosunTutorialAdvanceResult, laosunTutorialBeat,
  laosunTutorialSkipResult, narrateLaosunTutorial, runLaosunTutorialTick, scheduleLaosunTutorialTick,
} from "./useLaosunTutorialLineHandlers.js";

vi.mock("../../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});

const baseState = (inner = LAOSUN.stoveRoom, 世界 = {}) => ({
  time: 30, char: { name: "阿澈" }, room: { name: "鱼定村", npcs: [{ name: "老孙" }] }, innerRoomName: inner,
  varTree: { 世界: { 驻灶: { atStove: false, dishStore: [], roundLog: [] }, 灶艺: { dishSeq: 0 }, ...世界 } },
});

// 小型 store 替身：dispatch 把 changes.varTree（函数或值）套到状态上
function harness(state) {
  let cur = state;
  const logs = [];
  return {
    getState: () => cur,
    set: (patch) => { cur = { ...cur, ...patch }; },
    logs,
    dispatch: (res) => {
      const v = res?.changes?.varTree;
      if (v) cur = { ...cur, varTree: typeof v === "function" ? v(cur.varTree) : v };
      logs.push(...(res?.logs || []));
    },
  };
}

afterEach(() => vi.restoreAllMocks());

describe("结果构造", () => {
  it("不在饭馆拜不了灶，零写入并说明原因", () => {
    const res = laosunTutorialAcceptResult(baseState("村口"));
    expect(res.ok).toBe(false);
    expect(res.changes).toEqual({});
    expect(res.logs[0].text).toContain("老孙饭馆");
  });

  it("拜灶、搁下都只写事实行；搁下后接着学从原步续上", () => {
    const h = harness(baseState("老孙饭馆"));
    const acc = laosunTutorialAcceptResult(h.getState());
    expect(acc.logs[0].text).toContain("眼下这一步：起灶");
    h.dispatch(acc);
    const sk = laosunTutorialSkipResult(h.getState());
    h.dispatch(sk);
    expect(readLaosunTutorial(h.getState().varTree).status).toBe("skipped");
    const re = laosunTutorialAcceptResult(h.getState());
    expect(re).toMatchObject({ ok: true, resumed: true });
    expect(laosunTutorialSkipResult(baseState()).ok).toBe(false);
  });

  it("没开始的档推进返回 null", () => {
    expect(laosunTutorialAdvanceResult(baseState())).toBeNull();
  });
});

describe("处理器与推进", () => {
  it("人已在老孙灶前时拜灶：起灶当场勾掉，只叫一次说书人", () => {
    const h = harness(baseState(LAOSUN.stoveRoom, { 驻灶: { atStove: true, venueId: LAOSUN.kitchenId, dishStore: [], roundLog: [] } }));
    const narrate = vi.fn();
    const api = createLaosunTutorialLineHandlers({ getState: h.getState, dispatch: h.dispatch, narrate });
    const res = api.handleLaosunTutorialAccept();
    expect(res.reached).toEqual(["stove"]);
    expect(readLaosunTutorial(h.getState().varTree).step).toBe("cook");
    expect(narrate).toHaveBeenCalledTimes(1);
    expect(narrate.mock.calls[0][0]).toMatchObject({ phase: "accept", reached: "起灶" });
    expect(narrate.mock.calls[0][0].next).toContain("做一道");
    expect(runLaosunTutorialTick({ getState: h.getState, dispatch: h.dispatch, narrate })).toBeNull();
  });

  it("做了一道菜：推进一步并叫说书人；再跑一次不重复写", () => {
    const h = harness(baseState(LAOSUN.stoveRoom, { 驻灶: { atStove: true, venueId: LAOSUN.kitchenId, dishStore: [], roundLog: [] } }));
    const narrate = vi.fn();
    createLaosunTutorialLineHandlers({ getState: h.getState, dispatch: h.dispatch, narrate: null }).handleLaosunTutorialAccept();
    const vt = h.getState().varTree;
    h.set({ varTree: { ...vt, 世界: { ...vt.世界, 灶艺: { dishSeq: 1 }, 驻灶: { ...vt.世界.驻灶, dishStore: [{ seq: 1, name: "坨坨肉", portions: 1 }] } } } });
    const adv = runLaosunTutorialTick({ getState: h.getState, dispatch: h.dispatch, narrate });
    expect(adv.reached).toEqual(["cook"]);
    expect(narrate.mock.calls[0][0]).toMatchObject({ phase: "step", dish: "坨坨肉" });
    expect(runLaosunTutorialTick({ getState: h.getState, dispatch: h.dispatch, narrate })).toBeNull();
    expect(narrate).toHaveBeenCalledTimes(1);
  });

  it("同一刻多次变更只排一次推进", async () => {
    const run = vi.fn();
    expect(scheduleLaosunTutorialTick(run)).toBe(true);
    expect(scheduleLaosunTutorialTick(run)).toBe(false);
    await Promise.resolve();
    expect(run).toHaveBeenCalledTimes(1);
    expect(scheduleLaosunTutorialTick(run)).toBe(true);
    await Promise.resolve();
    expect(run).toHaveBeenCalledTimes(2);
  });
});

describe("老孙叙事", () => {
  const state = () => ({ ...baseState("老孙饭馆"), varTree: { 世界: { 借灶: { tutorial: { status: "active", step: "cook" } } } } });

  it("落账之后写一行正文；没配 API 不叫", async () => {
    const dispatch = vi.fn();
    const call = vi.fn(async () => ({ ok: true, text: "老孙把围裙一甩「料先切匀了再说」。" }));
    const text = await narrateLaosunTutorial({ phase: "accept" }, { call, canAsk: () => true, getState: state, dispatch, getEpoch: () => 1, isEpochStale: () => false });
    expect(text).toContain("老孙");
    expect(call.mock.calls[0][0]).toBe("kitchen.laosunTutorial");
    expect(dispatch.mock.calls[0][0].logs[0]).toMatchObject({ t: "narrator" });
    const call2 = vi.fn();
    expect(await narrateLaosunTutorial({}, { call: call2, canAsk: () => false, dispatch })).toBeNull();
    expect(call2).not.toHaveBeenCalled();
  });

  it("等 AI 期间换了档：不写日志；AI 失败也零写入", async () => {
    const dispatch = vi.fn();
    let stale = false;
    const call = vi.fn(async () => { stale = true; return { ok: true, text: "正文" }; });
    expect(await narrateLaosunTutorial({}, { call, canAsk: () => true, getState: state, dispatch, getEpoch: () => 1, isEpochStale: () => stale })).toBeNull();
    const bad = vi.fn(async () => { throw new Error("断线"); });
    expect(await narrateLaosunTutorial({}, { call: bad, canAsk: () => true, getState: state, dispatch, getEpoch: () => 1, isEpochStale: () => false })).toBeNull();
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("beat 只给事实；提示词任务行不加正文", () => {
    const beat = laosunTutorialBeat(state(), { phase: "step", reached: ["stove"], step: "cook" });
    expect(beat).toMatchObject({ phase: "step", place: "鱼定村·老孙饭馆", reached: "起灶" });
    const lines = laosunTutorialBeatLines(beat);
    expect(lines).toContain("阶段：学灶途中");
    expect(lines).toContain("下一步：做一道");
    expect(laosunTutorialBeat(state(), { phase: "graduate", step: "done" }).next).toBe("");
  });
});
