// @vitest-environment jsdom
// 起灶统一 W2-4（QZ-5.3）：黄历下拉对账与收功面板单测。
// 覆盖：stoveRegistry 面板位与菜单项登记（key/label/order/hotkey/panel 且不撞 C/S/K/W）、
// 按日翻阅营收/菜品/苏唐总评、收功触发、邀请闲坐与围炉、点将明日（至多 3 位）、样式红线。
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
import { ALMANAC_MENU_ITEM, AlmanacPanel, registerAlmanacEntry } from "./AlmanacPanel.jsx";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("../../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});

describe("stoveRegistry 登记规范", () => {
  afterEach(() => resetStoveRegistry());

  it("登记到 almanac 面板位，右栏菜单项固定为 key:almanac / label:黄历 / order:40 / hotkey:A / panel:almanac", () => {
    registerStoveMenuItem({ key: "cook", label: "主厨", order: 10, hotkey: "C", panel: "cook" });
    registerStoveMenuItem({ key: "serve", label: "备餐", order: 20, hotkey: "S", panel: "serve" });
    registerStoveMenuItem({ key: "snack", label: "副厨", order: 30, hotkey: "K", panel: "snack" });
    registerStoveMenuItem({ key: "workshop", label: "工坊", order: 50, hotkey: "W", panel: "workshop" });

    registerAlmanacEntry();

    expect(stovePanelOf("almanac")).toBe(AlmanacPanel);
    const almanacItem = stoveMenuItems().find((m) => m.key === "almanac");
    expect(almanacItem).toEqual({
      key: "almanac",
      label: "黄历",
      order: 40,
      hotkey: "A",
      panel: "almanac",
    });
    expect(ALMANAC_MENU_ITEM.hotkey).toBe("A");
  });
});

describe("AlmanacPanel 渲染与交互", () => {
  let host;
  let root;

  const setStore = (overrides = {}) => {
    gameStore.setState({
      time: 24 * 8 + 20,
      inv: [],
      flags: [],
      log: [],
      char: { ...gameStore.getState().char, money: 88 },
      room: {
        name: "鱼定村",
        npcs: [
          { name: "老孙", pursuitInnerRoom: "老孙饭馆" },
          { name: "钱小菱", pursuitInnerRoom: "老孙饭馆" },
          { name: "崔大葱", pursuitInnerRoom: "老孙饭馆" },
          { name: "余味", pursuitInnerRoom: "老孙饭馆" },
        ],
      },
      innerRoomName: "老孙饭馆",
      companionState: { suTang: { unlocked: true, data: { name: "苏唐" }, mood: "开心" } },
      varTree: {
        角色: {
          老孙: { 好感度: 30 },
          钱小菱: { 好感度: 20 },
        },
        世界: {
          已认识人物: ["老孙", "钱小菱"],
          驻灶: {
            atStove: true,
            service: "closed",
            venueId: "kitchen_laosun",
            district: "鱼定村",
            innerRoom: "老孙饭馆",
            queue: ["老孙", "钱小菱"],
            served: 2,
            draft: ["老孙"],
          },
          黄历: {
            pages: [
              {
                day: 7,
                venueId: "kitchen_laosun",
                served: 2,
                revenue: 18,
                dishes: ["回锅肉"],
                snacksUsed: 1,
                fullService: "prep",
                mood: "开心",
                note: "苏唐总评（开心）：第 7 日顺风顺水。",
              },
              {
                day: 8,
                venueId: "kitchen_xibian",
                served: 3,
                revenue: 36,
                dishes: ["牦牛骨汤", "水煮肉片"],
                snacksUsed: 2,
                fullService: null,
                mood: "得意",
                note: "苏唐总评（得意）：第 8 日宾客盈门。",
              },
            ],
          },
          围炉夜话: {
            day: 7,
            told: ["cookware:iron_wok"],
            last: [{ id: "cookware:iron_wok", type: "锅具下落", name: "乌铁锅", quality: "蓝", place: "鱼定村·铁匠铺", how: "铺子有售" }],
          },
        },
      },
      ...overrides,
    });
  };

  beforeEach(() => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    setStore();
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  const render = (el) => act(() => root.render(el));

  it("默认展示最新黄历页并支持按日翻阅营收、菜品与苏唐总评", () => {
    const handlers = { handleAlmanacClose: vi.fn(), handleAlmanacDraft: vi.fn(), handleAlmanacFireside: vi.fn() };
    render(<AlmanacPanel ctx={{ handlers }} />);

    expect(host.textContent).toContain("5 位");
    expect(host.textContent).toContain("54 两");
    expect(host.textContent).toContain("牦牛骨汤、水煮肉片");
    expect(host.textContent).toContain("第 8 日宾客盈门");

    const prevBtn = [...host.querySelectorAll("button")].find((b) => b.textContent === "前一日");
    act(() => prevBtn.dispatchEvent(new MouseEvent("click", { bubbles: true })));

    expect(host.textContent).toContain("回锅肉");
    expect(host.textContent).toContain("代劳备餐");
    expect(host.textContent).toContain("第 7 日顺风顺水");

    const closeBtn = [...host.querySelectorAll("button")].find((b) => b.textContent === "今日收功落页");
    act(() => closeBtn.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(handlers.handleAlmanacClose).toHaveBeenCalledTimes(1);
  });

  it("空黄历状态给出清晰提示", () => {
    setStore({
      varTree: {
        世界: {
          驻灶: { atStove: true, service: "closed", draft: [] },
          黄历: { pages: [] },
        },
      },
    });
    render(<AlmanacPanel ctx={{ handlers: {} }} />);
    expect(host.textContent).toContain("黄历尚无记页");
  });

  it("点将明日支持增删与清空，满 3 位时禁用其余未选候选", () => {
    const handleAlmanacDraft = vi.fn();
    render(<AlmanacPanel ctx={{ handlers: { handleAlmanacDraft } }} />);

    const pickQian = [...host.querySelectorAll(".alm-tag")].find((b) => b.textContent === "钱小菱" && b.closest("[aria-label='点将明日']"));
    act(() => pickQian.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(handleAlmanacDraft).toHaveBeenCalledWith(["老孙", "钱小菱"]);

    const clearBtn = [...host.querySelectorAll("button")].find((b) => b.textContent === "清空点将");
    act(() => clearBtn.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(handleAlmanacDraft).toHaveBeenCalledWith([]);

    act(() => {
      setStore({
        varTree: {
          ...gameStore.getState().varTree,
          世界: {
            ...gameStore.getState().varTree.世界,
            驻灶: {
              ...gameStore.getState().varTree.世界.驻灶,
              draft: ["老孙", "钱小菱", "崔大葱"],
            },
          },
        },
      });
    });
    const fourth = [...host.querySelectorAll("[aria-label='点将明日'] .alm-tag")].find((b) => b.textContent === "余味");
    expect(fourth.disabled).toBe(true);
  });

  it("邀请闲坐与围炉展示已听线索、在场熟人挑选与开炉闸原因", () => {
    render(<AlmanacPanel ctx={{ handlers: { handleAlmanacFireside: vi.fn() } }} />);
    expect(host.textContent).toContain("乌铁锅");
    expect(host.textContent).toContain("已听线索 1 条");
    const inviteBtn = [...host.querySelectorAll("[aria-label='邀请闲坐与围炉'] .alm-tag")].find((b) => b.textContent === "老孙");
    expect(inviteBtn).toBeTruthy();
    act(() => inviteBtn.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(inviteBtn.getAttribute("aria-pressed")).toBe("true");
  });

  it("样式红线：零内联样式、零 emoji、零裸 px 字号", () => {
    const jsx = readFileSync("src/ui/panels/kitchen/AlmanacPanel.jsx", "utf8");
    const css = readFileSync("src/ui/panels/kitchen/almanacPanel.css", "utf8");
    expect(jsx).not.toMatch(/style=\{\{/);
    expect(jsx).not.toMatch(/\p{Extended_Pictographic}/u);
    expect(css).not.toMatch(/\p{Extended_Pictographic}/u);
    expect(css).not.toMatch(/font-size:\s*\d+px/i);
  });
});
