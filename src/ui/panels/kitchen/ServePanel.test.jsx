// @vitest-environment jsdom
// 起灶统一 W2-2（QZ-3.2 + QZ-3.4）：备餐下拉面板登记、选菜配酒校验、心愿/踢馆认栽、余味 3+1 银簪与样式红线。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gameStore } from "../../../store/gameStore.js";
import { ServePanel, SERVE_MENU_ITEM, registerServePanel } from "./ServePanel.jsx";
import {
  registerStoveMenuItem, resetStoveRegistry, stoveMenuItems, stovePanelOf,
} from "./stoveRegistry.js";
import { kitchenSelection } from "./kitchenSelection.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("../../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});

let host, root;
const render = (el) => act(() => root.render(el));
const click = (el) => act(() => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));

const seedStore = (extraStove = {}, extra = {}) => {
  gameStore.setState({
    time: 24 * 6 + 10,
    char: { ...gameStore.getState().char, money: 40, special: {} },
    inv: [
      { name: "溪边青稞米酒", quality: "紫", tags: ["酒", "米酒"] },
      { name: "陈年青稞酒", quality: "橙", tags: ["酒"] },
    ],
    room: { name: "鱼定村", npcs: [] },
    innerRoomName: "老孙饭馆",
    companionState: {},
    varTree: {
      世界: {
        驻灶: {
          atStove: true,
          service: "open",
          venueId: "kitchen_laosun",
          queue: ["才旦", "卓玛"],
          dishStore: [
            { seq: 1, name: "红烧牦牛", materials: ["牦牛腱子肉"], techniqueId: "烧", flavorId: "xianxiang", base: 92, portions: 2 },
            { seq: 2, name: "松茸鸡汤", materials: ["熊山松茸"], techniqueId: "炖", flavorId: "qingdan", base: 90, portions: 1 },
            { seq: 3, name: "蜂蜜玫瑰酥", materials: ["雪山野蜂蜜"], techniqueId: "烤", flavorId: "tian", base: 86, portions: 1 },
          ],
          wishes: { 才旦: "想吃鲜香的红烧牦牛" },
          roundLog: [],
          ...extraStove,
        },
        灶艺: {
          踢馆: { chuan1: { won: true, score: 85, day: 5 } },
          余味星: { tier: 1, pinned: [{ day: 3, tier: 1, avg: 78 }] },
        },
      },
    },
    ...extra,
  });
};

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  kitchenSelection.getState().reset();
  seedStore();
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("stoveRegistry 登记契约", () => {
  it("备餐面板登记到 serve 位；右栏菜单固定 key=serve, label=备餐, order=20, hotkey=S, panel=serve 且不占 C/K/A/W", () => {
    resetStoveRegistry();
    registerStoveMenuItem({ key: "cook", label: "主厨", order: 10, hotkey: "C", panel: "cook" });
    registerStoveMenuItem({ key: "snack", label: "副厨", order: 30, hotkey: "K", panel: "snack" });
    registerStoveMenuItem({ key: "almanac", label: "黄历", order: 40, hotkey: "A", panel: "almanac" });
    registerStoveMenuItem({ key: "workshop", label: "工坊", order: 50, hotkey: "W", panel: "workshop" });
    registerServePanel();

    expect(stovePanelOf("serve")).toBe(ServePanel);
    const items = stoveMenuItems();
    const serveItem = items.find((m) => m.key === "serve");
    expect(serveItem).toMatchObject({
      key: "serve",
      label: "备餐",
      order: 20,
      hotkey: "S",
      panel: "serve",
    });
    expect(["C", "K", "A", "W"]).not.toContain(SERVE_MENU_ITEM.hotkey);
    expect(items.map((m) => m.key)).toEqual(["cook", "serve", "snack", "almanac", "workshop"]);
  });
});

describe("备餐面板：选菜、配酒、去处校验与反馈", () => {
  it("从菜库直达带上选中的菜；库存换掉后仍可选择现有菜", () => {
    kitchenSelection.getState().set({ serveSeq: 2 });
    render(<ServePanel ctx={{ handlers: {} }} />);
    expect(host.querySelector('.km-cell[aria-pressed="true"]').textContent).toContain("松茸鸡汤");
    act(() => seedStore({ dishStore: [{ seq: 4, name: "热豆腐", materials: ["雅江嫩豆腐"], techniqueId: "炖", base: 80, portions: 1 }] }));
    click(host.querySelector(".km-cell"));
    expect(host.querySelector('.km-cell[aria-pressed="true"]').textContent).toContain("热豆腐");
    const submit = [...host.querySelectorAll("button")].find((b) => b.textContent === "端菜上席");
    click(submit);
    expect(host.querySelector('[role="status"]').textContent).toContain("接不上备餐");
  });
  it("展示客人 ⟦心愿⟧、菜库选菜与可选酒水，点击端菜上席走 handleServeDishes 并显示结算反馈", () => {
    const handleServeDishes = vi.fn(() => ({
      served: [{ guest: "才旦", dish: "红烧牦牛", score: 100, band: "绝品", pay: 12, favor: 4 }],
      logs: [{ t: "stat", text: "  「红烧牦牛」端给才旦 · 实评 100（绝品）· 收银 12 两 · 好感 +4 · 心愿对味+5 · 配溪边青稞米酒" }],
    }));
    render(<ServePanel ctx={{ handlers: { handleServeDishes } }} />);

    expect(host.querySelector('[data-testid="serve-guest-wish"]').textContent).toContain("想吃鲜香的红烧牦牛");
    const submitBtn = () => [...host.querySelectorAll("button")].find((b) => b.textContent === "端菜上席");
    expect(submitBtn().disabled).toBe(true);

    const beefBtn = [...host.querySelectorAll(".km-cell")].find((b) => b.textContent.includes("红烧牦牛"));
    click(beefBtn);
    expect(host.textContent).toContain("评分预演");
    expect(host.textContent).toContain("心愿对味");

    const wineSelect = host.querySelector('select[aria-label="席上酒水"]');
    act(() => {
      wineSelect.value = "溪边青稞米酒";
      wineSelect.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(submitBtn().disabled).toBe(false);
    click(submitBtn());

    expect(handleServeDishes).toHaveBeenCalledWith(
      [{ seq: 1, guest: "才旦", wine: "溪边青稞米酒" }],
      expect.objectContaining({ key: "stoveOpen" }),
    );
    expect(host.querySelector('[role="status"]').textContent).toContain("心愿对味+5");
  });

  it("野炊时没指定去处，默认走篝火分食去处（起灶统一 W4-1 野炊接线）", () => {
    seedStore({ service: "closed", queue: ["才旦"], scene: { kind: "camp", district: "鱼定村", innerRoom: "老孙饭馆", cookwareId: "x" } });
    const handleServeDishes = vi.fn(() => ({ served: [], logs: [] }));
    render(<ServePanel ctx={{ handlers: { handleServeDishes } }} />);
    expect(host.textContent).toContain("篝火分食");
    click([...host.querySelectorAll(".km-cell")].find((b) => b.textContent.includes("红烧牦牛")));
    click([...host.querySelectorAll("button")].find((b) => b.textContent === "端菜上席"));
    expect(handleServeDishes).toHaveBeenCalledWith(
      [expect.objectContaining({ seq: 1, guest: "才旦" })],
      expect.objectContaining({ key: "campServe" }),
    );
  });

  it("按自定义去处校验 maxFood 与 wineRule=required / none", () => {
    const reqDest = { key: "feast", label: "大宴", maxFood: 1, wineRule: "required", settle: vi.fn() };
    render(<ServePanel ctx={{ handlers: {} }} destination={reqDest} />);
    const cells = [...host.querySelectorAll(".km-cell")];
    click(cells[0]);
    expect(cells[1].disabled).toBe(false);
    click(cells[1]);
    expect(cells[0].getAttribute("aria-pressed")).toBe("false");
    expect(cells[1].getAttribute("aria-pressed")).toBe("true");
    const submit = [...host.querySelectorAll("button")].find((b) => b.textContent === "端菜上席");
    expect(submit.disabled).toBe(true);
    expect(host.textContent).toContain("须配一壶酒水");

    const noneDest = { key: "picnic", label: "野炊", maxFood: 2, wineRule: "none", settle: vi.fn() };
    render(<ServePanel ctx={{ handlers: {} }} destination={noneDest} />);
    expect(host.querySelector('select[aria-label="席上酒水"]')).toBeNull();
    expect(host.textContent).toContain("不可配酒");
  });

  it("踢馆认栽：展示待收厨侠并点击收下认栽走 handleDuelConcede", () => {
    const handleDuelConcede = vi.fn(() => ({
      logs: [{ t: "stat", text: "  芮阿椒认栽：赔 5 两、掏出看家料「锦官豆瓣酱」，从此收为常客（好感 +15）。" }],
    }));
    render(<ServePanel ctx={{ handlers: { handleDuelConcede } }} />);
    expect(host.textContent).toContain("芮阿椒");
    const concedeBtn = [...host.querySelectorAll("button")].find((b) => b.textContent === "收下认栽");
    click(concedeBtn);
    expect(handleDuelConcede).toHaveBeenCalledWith(expect.objectContaining({ key: "chuan1", name: "芮阿椒" }));
    expect(host.querySelector('[role="status"]').textContent).toContain("锦官豆瓣酱");
  });
});

describe("余味 3+1 开席与鱼尾银簪交互", () => {
  it("已选三菜被打包或吃完后可直接重新备席，不被旧选项占满", () => {
    render(<ServePanel ctx={{ handlers: {} }} />);
    click([...host.querySelectorAll('[role="tab"]')].find((b) => b.textContent.includes("余味 3+1")));
    for (const cell of [...host.querySelectorAll(".km-cell")]) click(cell);
    act(() => seedStore({ dishStore: [{ seq: 4, name: "热豆腐", materials: ["雅江嫩豆腐"], techniqueId: "炖", base: 80, portions: 1 }] }));
    click(host.querySelector(".km-cell"));
    expect(host.querySelector('.km-cell[aria-pressed="true"]').textContent).toContain("热豆腐");
    expect(host.textContent).toContain("已选 1 / 3");
  });
  it("切到余味分栏：展示当前银簪与历次记录，凑齐 3+1 后预览米酒配甜 +10 并调用 handleYuweiGrandServe", () => {
    const handleYuweiGrandServe = vi.fn(() => ({
      verdict: { tier: 2, avg: 90, bonusApplied: 10 },
      logs: [{ t: "sys", text: "  ✦ 余味大阵仗定星：四线均分 90，第2星落账（米酒配甜 +10）。" }],
    }));
    render(<ServePanel ctx={{ handlers: { handleYuweiGrandServe } }} />);
    const yuweiTab = [...host.querySelectorAll('[role="tab"]')].find((b) => b.textContent.includes("余味 3+1 开席"));
    click(yuweiTab);

    expect(host.textContent).toContain("一支鱼尾银簪");
    expect(host.textContent).toContain("第 3 日簪第 1 星");

    const openBtn = () => [...host.querySelectorAll("button")].find((b) => b.textContent === "开席请余味定星");
    expect(openBtn().disabled).toBe(true);

    for (const name of ["红烧牦牛", "松茸鸡汤", "蜂蜜玫瑰酥"]) {
      const btn = [...host.querySelectorAll(".km-cell")].find((b) => b.textContent.includes(name));
      click(btn);
    }
    const wineSelect = host.querySelector('select[aria-label="余味开席酒水"]');
    act(() => {
      wineSelect.value = "0";
      wineSelect.dispatchEvent(new Event("change", { bubbles: true }));
    });

    expect(host.textContent).toContain("米酒配甜，小吃线 +10");
    expect(host.textContent).toContain("两支鱼尾银簪");
    expect(openBtn().disabled).toBe(false);

    click(openBtn());
    expect(handleYuweiGrandServe).toHaveBeenCalledWith({ dishSeqs: [1, 2, 3], wineIndex: 0 });
    expect(host.querySelector('[role="status"]').textContent).toContain("第2星落账");
  });
});

describe("样式红线", () => {
  it("ServePanel.jsx 与 servePanel.css 零内联样式、零 emoji、零渐变阴影、圆角只 0/2px、无裸色值", () => {
    for (const path of ["src/ui/panels/kitchen/ServePanel.jsx", "src/ui/panels/kitchen/servePanel.css"]) {
      const text = readFileSync(path, "utf8");
      expect(text, path).not.toMatch(/style=\{\{/);
      expect(text, path).not.toMatch(/\p{Extended_Pictographic}/u);
      expect(text, path).not.toMatch(/gradient|box-shadow|text-shadow|drop-shadow/);
      for (const m of text.matchAll(/border-radius:\s*([^;]+);/g)) {
        expect(["0", "2px"]).toContain(m[1].trim());
      }
      expect(text, path).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    }
  });
});
