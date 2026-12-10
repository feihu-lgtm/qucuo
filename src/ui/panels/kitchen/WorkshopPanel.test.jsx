// @vitest-environment jsdom
// 起灶统一 W2-5（QZ-8.5）：五坊 50 工艺自由下料面板、登记表入口、营业禁下料闸与样式红线单测。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gameStore } from "../../../store/gameStore.js";
import {
  registerStoveMenuItem,
  resetStoveRegistry,
  stoveMenuItems,
  stovePanelOf,
} from "./stoveRegistry.js";
import { WorkshopPanel, WORKSHOP_MENU_ITEM, registerWorkshopStoveEntry } from "./WorkshopPanel.jsx";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("../../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});

let host;
let root;

function setupStore({ service = "closed", slots = [], inv = ["大米", "甜酒曲", "蜂蜜", "五花肉", "海盐"] } = {}) {
  gameStore.setState({
    time: 24 * 6 + 9,
    inv,
    char: { ...gameStore.getState().char, neigong: 45 },
    room: { name: "鱼定村", npcs: [] },
    innerRoomName: "灶房",
    companionState: {},
    log: [],
    varTree: {
      世界: {
        驻灶: {
          atStove: true,
          service,
          venueId: "homestead_stove",
          queue: [],
          served: 0,
        },
        工坊: { slots },
      },
    },
  });
}

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  setupStore();
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  resetStoveRegistry();
});

const render = (el) => act(() => root.render(el));

describe("stoveRegistry 登记与快捷键规范", () => {
  it("登记到 workshop 面板位，菜单项严格匹配 key/label/order/hotkey/panel 且不撞 C/S/K/A", () => {
    registerStoveMenuItem({ key: "cook", label: "主厨", order: 10, hotkey: "C", panel: "cook" });
    registerStoveMenuItem({ key: "serve", label: "备餐", order: 20, hotkey: "S", panel: "serve" });
    registerStoveMenuItem({ key: "snack", label: "副厨", order: 30, hotkey: "K", panel: "snack" });
    registerStoveMenuItem({ key: "almanac", label: "黄历", order: 40, hotkey: "A", panel: "almanac" });

    registerWorkshopStoveEntry();

    expect(stovePanelOf("workshop")).toBe(WorkshopPanel);
    const item = stoveMenuItems().find((m) => m.key === "workshop");
    expect(item).toEqual(WORKSHOP_MENU_ITEM);
    expect(item).toEqual({
      key: "workshop",
      label: "工坊",
      order: 50,
      hotkey: "W",
      panel: "workshop",
    });
  });
});

describe("五坊 50 工艺浏览与自由下料表单", () => {
  it("可切换全部五坊并浏览每坊 10 门共 50 门工艺大类", () => {
    render(<WorkshopPanel ctx={{ handlers: {} }} />);
    const tabs = [...host.querySelectorAll('[role="tab"]')];
    expect(tabs).toHaveLength(5);
    expect(tabs.map((t) => t.textContent)).toEqual([
      expect.stringContaining("酒窖"),
      expect.stringContaining("菜畦"),
      expect.stringContaining("檐下晾腊"),
      expect.stringContaining("灶角老卤"),
      expect.stringContaining("冷窖乳酪甜品"),
    ]);

    let totalCrafts = 0;
    for (const tab of tabs) {
      act(() => tab.dispatchEvent(new MouseEvent("click", { bubbles: true })));
      const options = host.querySelectorAll('[role="option"]');
      expect(options).toHaveLength(10);
      totalCrafts += options.length;
    }
    expect(totalCrafts).toBe(50);
  });

  it("非营业态（service === closed）下选料并点击开槽下料调用 handleWorkshopStart", () => {
    const handleWorkshopStart = vi.fn(() => ({ slot: { id: "ws_1" } }));
    render(<WorkshopPanel ctx={{ handlers: { handleWorkshopStart } }} />);

    const riceBtn = [...host.querySelectorAll(".ws-inv-btn")].find((b) => b.textContent.includes("大米"));
    const quBtn = [...host.querySelectorAll(".ws-inv-btn")].find((b) => b.textContent.includes("甜酒曲"));
    act(() => riceBtn.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    act(() => quBtn.dispatchEvent(new MouseEvent("click", { bubbles: true })));

    const startBtn = host.querySelector('[data-action="workshop-start"]');
    expect(startBtn.disabled).toBe(false);
    act(() => startBtn.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(handleWorkshopStart).toHaveBeenCalledWith({
      workshopId: "cellar",
      craftId: "cellar_rice_wine",
      materials: ["大米", "甜酒曲"],
    });
  });

  it("营业态（service === open）启用营业禁下料闸：禁用下料按钮、显示明确提示且点击不触发", () => {
    setupStore({ service: "open" });
    const handleWorkshopStart = vi.fn();
    render(<WorkshopPanel ctx={{ handlers: { handleWorkshopStart } }} />);

    expect(host.querySelector('[data-service-gate="open"]')).toBeTruthy();
    expect(host.textContent).toContain("当前正在营业，工坊暂禁开槽下料");

    const riceBtn = [...host.querySelectorAll(".ws-inv-btn")].find((b) => b.textContent.includes("大米"));
    const quBtn = [...host.querySelectorAll(".ws-inv-btn")].find((b) => b.textContent.includes("甜酒曲"));
    act(() => riceBtn.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    act(() => quBtn.dispatchEvent(new MouseEvent("click", { bubbles: true })));

    const startBtn = host.querySelector('[data-action="workshop-start"]');
    expect(startBtn.disabled).toBe(true);
    expect(startBtn.textContent).toContain("营业中暂禁下料");
    act(() => startBtn.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(handleWorkshopStart).not.toHaveBeenCalled();
  });

  it("展示在槽进度与已熟槽位，支持照料、说书人起名与起收成货交互", async () => {
    const slots = [
      {
        id: "slot_active",
        workshopId: "cellar",
        craftId: "cellar_yellow_wine",
        materials: [{ name: "大米", quality: "白" }, { name: "麦曲", quality: "白" }],
        startDay: 4,
        lastBeatDay: 6,
        beatsDone: 1,
        targetBeats: 4,
        state: "active",
        fitScore: 66,
        neigong: 45,
        neigongBoosted: false,
        rhythmHits: 0,
        lastTendBeat: -1,
        lastChannelDay: -1,
        cellarMatch: null,
        aiNaming: null,
      },
      {
        id: "slot_ready",
        workshopId: "cellar",
        craftId: "cellar_rice_wine",
        materials: [{ name: "大米", quality: "白" }, { name: "甜酒曲", quality: "白" }],
        startDay: 3,
        lastBeatDay: 6,
        beatsDone: 2,
        targetBeats: 2,
        state: "ready",
        fitScore: 76,
        neigong: 45,
        neigongBoosted: false,
        rhythmHits: 1,
        lastTendBeat: 1,
        lastChannelDay: -1,
        cellarMatch: null,
        aiNaming: {
          ok: true,
          source: "ai",
          name: "雪溪甜酿",
          stars: 4,
          quality: "紫",
          tastingNote: "米香清冽，微甜回甘。",
          flavorTags: ["清甜", "米香"],
        },
      },
    ];
    setupStore({ service: "open", slots });
    const handlers = {
      handleWorkshopTend: vi.fn(),
      handleWorkshopName: vi.fn(async () => null),
      handleWorkshopHarvest: vi.fn(async () => null),
      handleWorkshopCancel: vi.fn(),
    };
    render(<WorkshopPanel ctx={{ handlers }} />);

    expect(host.textContent).toContain("雪溪甜酿");
    expect(host.textContent).toContain("说书人赐名");
    expect(host.textContent).toContain("米香清冽");

    const activeCard = host.querySelector('[data-slot-id="slot_active"]');
    const tendBtn = [...activeCard.querySelectorAll("button")].find((b) => b.textContent.includes("搅曲封泥"));
    act(() => tendBtn.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(handlers.handleWorkshopTend).toHaveBeenCalledWith({ slotId: "slot_active" });

    const readyCard = host.querySelector('[data-slot-id="slot_ready"]');
    const nameBtn = [...readyCard.querySelectorAll("button")].find((b) => b.textContent.includes("说书人"));
    await act(async () => {
      nameBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(handlers.handleWorkshopName).toHaveBeenCalledWith({ slotId: "slot_ready" });

    const harvestBtn = [...readyCard.querySelectorAll("button")].find((b) => b.textContent.includes("起收成货"));
    await act(async () => {
      harvestBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(handlers.handleWorkshopHarvest).toHaveBeenCalledWith({ slotId: "slot_ready" });
  });
});

describe("工坊面板样式与分层红线", () => {
  it("WorkshopPanel.jsx 与 workshopPanel.css 零内联样式、零 emoji、不直引 domain/rules", () => {
    const jsx = readFileSync("src/ui/panels/kitchen/WorkshopPanel.jsx", "utf8");
    const css = readFileSync("src/ui/panels/kitchen/workshopPanel.css", "utf8");
    expect(jsx).not.toMatch(/style=\{\{/);
    expect(jsx).not.toMatch(/\p{Extended_Pictographic}/u);
    expect(css).not.toMatch(/\p{Extended_Pictographic}/u);
    expect(jsx).not.toMatch(/from\s+["'][^"']*domain\/rules/);
  });
});
