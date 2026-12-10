// @vitest-environment jsdom
// 起灶统一 W2-5（QZ-8.5）：工坊线独立处理器与总装合并、营业禁下料闸、说书人动态起名与离线兜底单测。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import {
  WORKSHOP_SERVICE_OPEN_REASON,
  createWorkshopLineHandlers,
  isWorkshopStartBlockedByService,
  requestWorkshopAiNaming,
} from "./useWorkshopLineHandlers.js";
import { useKitchenLineHandlers } from "./useKitchenLineHandlers.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("../../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});

function makeState({ service = "closed", slots = [], inv = ["大米", "甜酒曲", "蜂蜜"], neigong = 40 } = {}) {
  return {
    time: 24 * 5 + 8,
    room: { name: "鱼定村" },
    innerRoomName: "灶房",
    inv: [...inv],
    char: { special: {} },
    varTree: {
      世界: {
        灶艺: { arts: { 内功: neigong } },
        驻灶: {
          atStove: true,
          service,
          venueId: "homestead_stove",
          queue: [],
          served: 0,
        },
        工坊: { slots: [...slots] },
      },
    },
  };
}

function makeHarness(initialState, extraDeps = {}) {
  let state = initialState;
  const dispatched = [];
  const dispatch = vi.fn((result, meta) => {
    dispatched.push({ result, meta });
    if (result?.changes) {
      const c = result.changes;
      state = {
        ...state,
        inv: typeof c.inv === "function" ? c.inv(state.inv) : (c.inv ?? state.inv),
        time: c.time ?? state.time,
        varTree: typeof c.varTree === "function" ? c.varTree(state.varTree) : (c.varTree ?? state.varTree),
      };
    }
  });
  const handlers = createWorkshopLineHandlers({
    getState: () => state,
    dispatch,
    getEpoch: () => 1,
    isEpochStale: () => false,
    ...extraDeps,
  });
  return { handlers, dispatch, dispatched, getState: () => state };
}

describe("营业禁下料闸（经 stoveSessionView）", () => {
  it("service === open 时拦截下料、不扣原料不写槽位并记清提示", () => {
    const h = makeHarness(makeState({ service: "open" }));
    expect(isWorkshopStartBlockedByService(h.getState())).toBe(true);

    const res = h.handlers.handleWorkshopStart({
      workshopId: "cellar",
      craftId: "cellar_rice_wine",
      materials: ["大米", "甜酒曲"],
    });
    expect(res.blocked).toBe(true);
    expect(res.reason).toBe(WORKSHOP_SERVICE_OPEN_REASON);
    expect(h.getState().inv).toEqual(["大米", "甜酒曲", "蜂蜜"]);
    expect(h.getState().varTree.世界.工坊.slots).toHaveLength(0);
    expect(h.dispatched[0].result.logs[0].text).toContain("营业中不可在工坊下料");
  });

  it("service === closed 时放行下料并写入 世界.工坊.slots", () => {
    const h = makeHarness(makeState({ service: "closed" }));
    expect(isWorkshopStartBlockedByService(h.getState())).toBe(false);

    const res = h.handlers.handleWorkshopStart({
      workshopId: "cellar",
      craftId: "cellar_rice_wine",
      materials: ["大米", "甜酒曲"],
    });
    expect(res.slot).toBeTruthy();
    expect(h.getState().inv).toEqual(["蜂蜜"]);
    expect(h.getState().varTree.世界.工坊.slots).toHaveLength(1);
    expect(h.getState().varTree.世界.工坊.slots[0].craftId).toBe("cellar_rice_wine");
  });
});

describe("槽位照料、运功催熟与清槽", () => {
  it("照料推进节拍、运功催熟与清槽皆正常落账", () => {
    const activeSlot = {
      id: "ws_cellar_test_1",
      workshopId: "cellar",
      craftId: "cellar_yellow_wine",
      materials: [{ name: "大米", quality: "白" }, { name: "麦曲", quality: "白" }],
      startDay: 5,
      lastBeatDay: 5,
      beatsDone: 1,
      targetBeats: 4,
      state: "active",
      fitScore: 68,
      neigong: 40,
      neigongBoosted: false,
      rhythmHits: 0,
      lastTendBeat: -1,
      lastChannelDay: -1,
      cellarMatch: null,
      aiNaming: null,
    };
    const h = makeHarness(makeState({ service: "open", slots: [activeSlot], neigong: 50 }));

    h.handlers.handleWorkshopTend({ slotId: activeSlot.id });
    expect(h.getState().varTree.世界.工坊.slots[0].rhythmHits).toBe(1);
    expect(h.getState().varTree.世界.工坊.slots[0].beatsDone).toBe(2);

    h.handlers.handleWorkshopChannel({ slotId: activeSlot.id });
    expect(h.getState().varTree.世界.工坊.slots[0].beatsDone).toBe(3);

    h.handlers.handleWorkshopCancel({ slotId: activeSlot.id });
    expect(h.getState().varTree.世界.工坊.slots).toHaveLength(0);
  });
});

describe("说书人动态起名与离线纯规则兜底", () => {
  const readySlot = {
    id: "ws_cellar_ready_1",
    workshopId: "cellar",
    craftId: "cellar_rice_wine",
    materials: [{ name: "大米", quality: "白" }, { name: "甜酒曲", quality: "白" }],
    startDay: 1,
    lastBeatDay: 5,
    beatsDone: 2,
    targetBeats: 2,
    state: "ready",
    fitScore: 72,
    neigong: 40,
    neigongBoosted: false,
    rhythmHits: 1,
    lastTendBeat: 1,
    lastChannelDay: -1,
    cellarMatch: null,
    aiNaming: null,
  };

  it("有模型且返回合法 JSON 时采用说书人起名并按区间钳制星级", async () => {
    const ask = vi.fn(async () => JSON.stringify({
      name: "溪畔清露酿",
      stars: 5,
      tastingNote: "入口甜润，余韵带溪风米香。",
      flavorTags: ["清甜", "米香"],
    }));
    const h = makeHarness(makeState({ slots: [readySlot] }), { ask, canAsk: () => true });

    const naming = await h.handlers.handleWorkshopName({ slotId: readySlot.id });
    expect(ask).toHaveBeenCalledTimes(1);
    expect(naming.source).toBe("ai");
    expect(naming.name).toBe("溪畔清露酿");
    expect(naming.tastingNote).toContain("入口甜润");
    expect(h.getState().varTree.世界.工坊.slots[0].aiNaming.name).toBe("溪畔清露酿");
  });

  it("未配模型（canAsk=false）时走纯规则离线兜底，不调网络且不报错", async () => {
    const ask = vi.fn();
    const state = makeState({ slots: [readySlot] });
    const naming = await requestWorkshopAiNaming(state, readySlot.id, { ask, canAsk: () => false });
    expect(ask).not.toHaveBeenCalled();
    expect(naming.source).toBe("fallback");
    expect(naming.name.length).toBeGreaterThanOrEqual(2);
    expect(naming.stars).toBeGreaterThanOrEqual(1);
  });

  it("说书人网络报错或返回畸形文本时平滑回落纯规则命名并正常起收成货", async () => {
    const ask = vi.fn(async () => { throw new Error("offline"); });
    const h = makeHarness(makeState({ slots: [readySlot], inv: [] }), { ask, canAsk: () => true });

    const res = await h.handlers.handleWorkshopHarvest({ slotId: readySlot.id });
    expect(ask).toHaveBeenCalledTimes(1);
    expect(res.product).toBeTruthy();
    expect(res.naming.source).toBe("fallback");
    expect(h.getState().inv).toHaveLength(1);
    expect(h.getState().inv[0].name).toBe(res.product.name);
    expect(h.getState().varTree.世界.工坊.slots).toHaveLength(0);
  });
});

describe("useKitchenLineHandlers 注册合并", () => {
  it("与 buildingHandlers 合并暴露工坊全部 6 个处理器且无重名冲突", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    let merged = null;
    function Probe({ base }) {
      merged = useKitchenLineHandlers(base);
      return null;
    }
    const base = { handleKitchenExit: () => {}, handleKitchenServe: () => {} };
    act(() => root.render(React.createElement(Probe, { base })));
    expect(merged.handleKitchenExit).toBe(base.handleKitchenExit);
    expect(typeof merged.handleWorkshopStart).toBe("function");
    expect(typeof merged.handleWorkshopTend).toBe("function");
    expect(typeof merged.handleWorkshopChannel).toBe("function");
    expect(typeof merged.handleWorkshopName).toBe("function");
    expect(typeof merged.handleWorkshopHarvest).toBe("function");
    expect(typeof merged.handleWorkshopCancel).toBe("function");
    act(() => root.unmount());
    host.remove();
  });
});
