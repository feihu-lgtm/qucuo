// @vitest-environment jsdom
// 起灶统一 W2-4（QZ-5.3）：收功流事件监听、苏唐总评写入世界.黄历（同日合并/40天留存）、
// 围炉闲坐与点将明日（updateSuTangDraft 至多 3 位）及 useKitchenLineHandlers 合并回归。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bindTurnRuntime } from "../../../features/turnRuntime.js";
import { getTurnContext, PHASE, turnMonitor, withTurnContext } from "../../../infra/turnMonitor.js";
import { gameStore } from "../../../store/gameStore.js";
import { ALMANAC_DAYS, KITCHEN_EVENTS, ROUND_GUESTS, readAlmanac, readStove } from "../../../domain/rules/kitchen/qizaoLedger.js";
import { recordAlmanacPage } from "../../../domain/rules/kitchen/suTangRules.js";
import {
  almanacDraftResult,
  buildSuTangClosingNote,
  closingAlmanacResult,
  emitKitchenEvent,
  useAlmanacLineHandlers,
} from "./useAlmanacLineHandlers.js";
import { useKitchenLineHandlers } from "./useKitchenLineHandlers.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
bindTurnRuntime({ getTurnContext, PHASE, turnMonitor, withTurnContext });

vi.mock("../../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});

const baseState = (extra = {}) => ({
  time: 24 * 5 + 20, // 第 5 日 戌初
  inv: [],
  flags: [],
  log: [],
  char: { ...gameStore.getState().char, money: 100 },
  room: { name: "鱼定村", npcs: [{ name: "老孙", pursuitInnerRoom: "老孙饭馆" }] },
  innerRoomName: "老孙饭馆",
  companionState: {
    suTang: { unlocked: true, data: { name: "苏唐" }, mood: "得意" },
  },
  varTree: {
    世界: {
      驻灶: {
        atStove: true,
        service: "closed",
        venueId: "kitchen_laosun",
        district: "鱼定村",
        innerRoom: "老孙饭馆",
        queue: ["老孙"],
        served: 1,
        servedToday: 2,
        earningsToday: 24,
        roundLog: [
          { guest: "老孙", dish: "回锅肉", pay: 14, snack: "冰粉" },
          { guest: "钱小菱", dish: "牦牛骨汤", pay: 10 },
        ],
        draft: [],
      },
    },
  },
  ...extra,
});

describe("收功流纯函数（closingAlmanacResult / buildSuTangClosingNote）", () => {
  it("苏唐在队时生成苏唐总评并走 sutang 频道，调用 recordAlmanacPage 写入世界.黄历", () => {
    const state = baseState();
    const res = closingAlmanacResult(state);
    expect(res.page).toMatchObject({
      day: 5,
      venueId: "kitchen_laosun",
      served: 2,
      revenue: 24,
      dishes: ["回锅肉", "牦牛骨汤"],
      snacksUsed: 1,
      mood: "得意",
    });
    expect(res.page.note).toContain("苏唐总评（得意）");
    expect(res.page.note).toContain("待客2位");
    expect(res.page.note).toContain("进账24两");
    expect(res.logs[0]).toMatchObject({ channel: "sutang" });

    const nextTree = res.changes.varTree(state.varTree);
    expect(readAlmanac(nextTree).pages).toHaveLength(1);
    expect(readAlmanac(nextTree).pages[0].note).toBe(res.page.note);
  });

  it("同日重复收功合并统计且留存不超过 40 天", () => {
    let vt = baseState().varTree;
    for (let d = 0; d < 45; d++) {
      vt = recordAlmanacPage(vt, { day: d, served: 1, revenue: 5, dishes: [`菜${d}`], mood: "开心" });
    }
    const state = baseState({ time: 24 * 44 + 20, varTree: vt });
    const res = closingAlmanacResult(state, { served: 2, revenue: 18, dishes: ["水煮肉片"], snacksUsed: 1 });
    const after = res.changes.varTree(vt);
    const pages = readAlmanac(after).pages;
    expect(pages).toHaveLength(ALMANAC_DAYS);
    expect(pages[0].day).toBe(5);
    const last = pages[pages.length - 1];
    expect(last.day).toBe(44);
    expect(last.served).toBe(3);
    expect(last.revenue).toBe(23);
    expect(last.dishes).toEqual(["菜44", "水煮肉片"]);
  });

  it("苏唐不在队时生成中性收功记账并走 sys 频道", () => {
    const note = buildSuTangClosingNote({ served: 1, revenue: 8, dishes: ["豆花"], snacksUsed: 0 }, { suTangPresent: false });
    expect(note).toContain("收功记账");
    const state = baseState({ companionState: {} });
    const res = closingAlmanacResult(state);
    expect(res.logs[0].t).toBe("sys");
    expect(res.logs[0].channel).toBeUndefined();
  });
});

describe("点将明日纯函数（almanacDraftResult）", () => {
  it("调用 updateSuTangDraft 去重并封顶 3 位，不碰驻灶其余字段", () => {
    const state = baseState();
    const res = almanacDraftResult(state, ["老孙", "钱小菱", "老孙", "崔大葱", "余味"]);
    expect(res.draft).toEqual(["老孙", "钱小菱", "崔大葱"]);
    expect(res.draft).toHaveLength(ROUND_GUESTS);
    const nextTree = res.changes.varTree(state.varTree);
    expect(readStove(nextTree).draft).toEqual(["老孙", "钱小菱", "崔大葱"]);
    expect(readStove(nextTree).draftDay).toBe(5);
    expect(readStove(nextTree).atStove).toBe(true);
  });

  it("传入空名单时清空点将", () => {
    const state = baseState();
    const res = almanacDraftResult(state, []);
    expect(res.draft).toEqual([]);
    const nextTree = res.changes.varTree(state.varTree);
    expect(readStove(nextTree).draft).toEqual([]);
  });
});

describe("useAlmanacLineHandlers 与 useKitchenLineHandlers 集成", () => {
  let host;
  let root;

  beforeEach(() => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    gameStore.setState(baseState());
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  it("挂载后监听 KITCHEN_EVENTS.SERVICE_CLOSED 自动收功落黄历，忽略非打烊事件", () => {
    let captured;
    function Harness({ buildingHandlers }) {
      captured = useKitchenLineHandlers(buildingHandlers);
      return null;
    }
    const baseHandlers = { handleKitchenEnter: vi.fn(), handleFoodNetwork: vi.fn() };
    act(() => root.render(React.createElement(Harness, { buildingHandlers: baseHandlers })));

    expect(typeof captured.handleKitchenEnter).toBe("function");
    expect(typeof captured.handleAlmanacClose).toBe("function");
    expect(typeof captured.handleAlmanacDraft).toBe("function");
    expect(typeof captured.handleAlmanacFireside).toBe("function");
    expect(typeof captured.handleAlmanacKitchenEvent).toBe("function");

    act(() => {
      emitKitchenEvent({ type: KITCHEN_EVENTS.SERVICE_OPENED, venueId: "kitchen_laosun" });
    });
    expect(readAlmanac(gameStore.getState().varTree).pages).toHaveLength(0);

    act(() => {
      emitKitchenEvent({ type: KITCHEN_EVENTS.SERVICE_CLOSED, venueId: "kitchen_laosun" });
    });
    const pages = readAlmanac(gameStore.getState().varTree).pages;
    expect(pages).toHaveLength(1);
    expect(pages[0]).toMatchObject({ day: 5, served: 2, revenue: 24 });
    expect(pages[0].note).toContain("苏唐总评");
  });

  it("handleAlmanacKitchenEvent 消费 stoveService 事件数组并在打烊时落页", () => {
    let handlers;
    function Harness() {
      handlers = useAlmanacLineHandlers({});
      return null;
    }
    act(() => root.render(React.createElement(Harness)));

    expect(handlers.handleAlmanacKitchenEvent([{ type: KITCHEN_EVENTS.GUEST_LEFT, name: "老孙" }])).toBe(false);
    expect(readAlmanac(gameStore.getState().varTree).pages).toHaveLength(0);

    let triggered;
    act(() => {
      triggered = handlers.handleAlmanacKitchenEvent([
        { type: KITCHEN_EVENTS.GUEST_LEFT, name: "老孙" },
        { type: KITCHEN_EVENTS.SERVICE_CLOSED },
      ]);
    });
    expect(triggered).toBe(true);
    expect(readAlmanac(gameStore.getState().varTree).pages).toHaveLength(1);
  });

  it("handleAlmanacDraft 写入世界.驻灶.draft 且封顶 3 位；handleAlmanacFireside 未达条件时安全拒绝", () => {
    let handlers;
    const handleFoodNetwork = vi.fn();
    function Harness() {
      handlers = useAlmanacLineHandlers({ handleFoodNetwork });
      return null;
    }
    act(() => root.render(React.createElement(Harness)));

    act(() => {
      handlers.handleAlmanacDraft(["甲", "乙", "丙", "丁"]);
    });
    expect(readStove(gameStore.getState().varTree).draft).toEqual(["甲", "乙", "丙"]);

    let firesideRes;
    act(() => {
      firesideRes = handlers.handleAlmanacFireside({ guests: ["老孙"], dayKey: "2026-12-10" });
    });
    expect(firesideRes.ok).toBe(false);
    expect(firesideRes.refuse).toBeTruthy();
    expect(handleFoodNetwork).not.toHaveBeenCalled();
  });
});
