// @vitest-environment jsdom
// 野炊独立处理器：门槛不过只出一句 err 零状态；起灶→做菜→来客→分食→收灶整圈走通；
// 厨房事件经 emit 广播；并进 kitchenHandlers 无重名。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import {
  campCookResult, campExtinguishResult, campLightResult, campNarrationPromptResult, campSeatGuestResult,
  campServeResult, campSiteCheckResult, createCampCookingHandlers, scheduleCampSiteCheck, useCampCookingLineHandlers,
} from "./useCampCookingLineHandlers.js";
import { useKitchenLineHandlers } from "./useKitchenLineHandlers.js";
import { KITCHEN_EVENTS, readStove } from "../../../domain/rules/kitchen/qizaoLedger.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("../../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});

const mkState = () => ({
  time: 24 * 4 + 19,
  room: { name: "大草甸" },
  innerRoomName: null,
  flags: [],
  inv: [{ name: "跑马会炭烤架" }, { name: "雅江嫩豆腐" }],
  char: { name: "阿青", money: 0, hp: [80, 100], special: { 体魄: 5, 身法: 5, 根骨: 5, 悟性: 5 } },
  varTree: { 世界: { 灶艺: {} }, 角色: {} },
});

// 测试侧的 applyResult：把结果折叠进内存 state
function harness(initial = mkState()) {
  let state = initial;
  const dispatched = [];
  const emitted = [];
  const dispatch = (result, meta) => {
    dispatched.push({ result, meta });
    const c = result.changes || {};
    const next = { ...state };
    if (c.varTree) next.varTree = typeof c.varTree === "function" ? c.varTree(next.varTree) : c.varTree;
    if (c.inv) next.inv = typeof c.inv === "function" ? c.inv(next.inv) : c.inv;
    if (c.char) next.char = c.char;
    if (c.time !== undefined) next.time = c.time;
    state = next;
  };
  const api = createCampCookingHandlers({ getState: () => state, dispatch, emit: (evts) => emitted.push(...evts) });
  return { api, dispatched, emitted, get state() { return state; } };
}

describe("野炊处理器纯结果构造", () => {
  it("门槛不过：一句 err 行、零状态、不放事件", () => {
    const noPot = campLightResult({ ...mkState(), inv: [] });
    expect(noPot.changes).toEqual({});
    expect(noPot.logs[0].t).toBe("err");
    expect(noPot.events).toEqual([]);
    expect(campCookResult(mkState(), {}).logs[0].t).toBe("err");
    expect(campSeatGuestResult(mkState(), "夜行人").logs[0].t).toBe("err");
    expect(campExtinguishResult(mkState()).logs[0].t).toBe("err");
    expect(campServeResult(mkState(), []).logs[0].t).toBe("err");
    expect(campSiteCheckResult(mkState())).toBeNull();
    expect(campNarrationPromptResult(mkState()).ok).toBe(false);
  });
});

describe("野炊整圈", () => {
  it("起灶→做菜→闻香来客→篝火分食→收灶，事件经 emit 广播", () => {
    const h = harness();
    h.api.handleCampLight({ cookwareId: "kaojia" });
    expect(readStove(h.state.varTree).scene).toMatchObject({ kind: "camp", cookwareId: "kaojia" });
    expect(h.dispatched[0].meta.feature).toBe("kitchen.campLight");

    const prompt = h.api.handleCampNarrationPrompt("light");
    expect(prompt.ok).toBe(true);
    expect(prompt.promptBundle.facts).toContain("跑马会炭烤架");

    h.api.handleCampCook({ materials: ["雅江嫩豆腐"], techniqueId: "炖" });
    const [dish] = readStove(h.state.varTree).dishStore;
    expect(dish.cookwareId).toBe("kaojia");

    h.api.handleCampSeatGuest("赶路人");
    expect(readStove(h.state.varTree).queue).toEqual(["赶路人"]);
    expect(h.api.handleCampSeatGuest("第二位").refused).toBeTruthy();

    h.api.handleCampServe([{ seq: dish.seq, guest: "赶路人" }]);
    expect(h.state.char.money).toBeGreaterThan(0);
    expect(readStove(h.state.varTree).dishStore).toEqual([]);

    h.api.handleCampExtinguish();
    expect(readStove(h.state.varTree)).toMatchObject({ atStove: false, scene: null, queue: [] });
    expect(h.emitted.map((e) => e.type)).toEqual([KITCHEN_EVENTS.STOVE_EXITED, KITCHEN_EVENTS.GUEST_LEFT]);
    expect(h.dispatched.every((d) => !("events" in d.result))).toBe(true);
  });
  it("换房扫账：人走火熄、剩菜随身", () => {
    const h = harness();
    h.api.handleCampLight();
    h.api.handleCampCook({ materials: ["雅江嫩豆腐"], techniqueId: "炖" });
    expect(h.api.handleCampSiteCheck()).toBeNull();
    const before = h.dispatched.length;
    // 人走到别处
    const moved = { ...h.state, room: { name: "后山平台" } };
    const away = createCampCookingHandlers({ getState: () => moved, dispatch: (r, m) => h.dispatched.push({ result: r, meta: m }), emit: () => {} });
    const res = away.handleCampSiteCheck();
    expect(res.feature).toBe("kitchen.campAway");
    expect(h.dispatched).toHaveLength(before + 1);
    expect(res.packed).toHaveLength(1);
  });
});

describe("换房扫账订阅（起灶统一 W4-1 接线）", () => {
  it("同一轮 store 变更只排一次扫账，微任务里跑完后可再排", async () => {
    const run = vi.fn();
    expect(scheduleCampSiteCheck(run)).toBe(true);
    expect(scheduleCampSiteCheck(run)).toBe(false);
    await Promise.resolve();
    expect(run).toHaveBeenCalledTimes(1);
    expect(scheduleCampSiteCheck(run)).toBe(true);
    await Promise.resolve();
    expect(run).toHaveBeenCalledTimes(2);
  });
  it("扫账幂等：收过一次灶后再扫不出任何结果", () => {
    const h = harness();
    h.api.handleCampLight();
    let state = { ...h.state, room: { name: "后山平台" } };
    const dispatch = (r) => { state = { ...state, varTree: r.changes.varTree(state.varTree) }; };
    const away = createCampCookingHandlers({ getState: () => state, dispatch, emit: () => {} });
    expect(away.handleCampSiteCheck()?.feature).toBe("kitchen.campAway");
    expect(away.handleCampSiteCheck()).toBeNull();
  });
});

describe("并进 kitchenHandlers", () => {
  it("useKitchenLineHandlers 合并野炊处理器且无重名冲突", () => {
    let merged = null;
    let own = null;
    function Probe() {
      merged = useKitchenLineHandlers({ handleKitchenEnter: vi.fn(), handleKitchenExit: vi.fn(), handleFoodNetwork: vi.fn() });
      own = useCampCookingLineHandlers();
      return null;
    }
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    act(() => {
      root.render(React.createElement(Probe));
    });
    for (const key of Object.keys(own)) expect(typeof merged[key], key).toBe("function");
    expect(Object.keys(own)).toEqual([
      "handleCampLight", "handleCampCook", "handleCampSeatGuest", "handleCampServe",
      "handleCampExtinguish", "handleCampSiteCheck", "handleCampNarrationPrompt",
    ]);
    act(() => root.unmount());
  });
});
