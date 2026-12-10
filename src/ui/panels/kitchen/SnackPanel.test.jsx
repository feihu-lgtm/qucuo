// @vitest-environment jsdom
// 起灶统一 W2-3（QZ-5.1 + QZ-5.2）：副厨小吃下拉面板、stoveRegistry 登记（hotkey K）、
// 苏唐全包两路独立挂点组件（兼顾副厨面板内触发与主厨插槽复用）单测。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gameStore } from "../../../store/gameStore.js";
import { unlockSuTang } from "../../../domain/rules/companion/companionAnimals.js";
import { SU_TANG_SNACKS } from "../../../domain/rules/companion/suTangKitchen.js";
import {
  EXTERNAL_CULINARY_ARTS,
  SNACK_STORE_ITEM_CAP,
} from "../../../domain/rules/kitchen/suTangRules.js";
import {
  registerStoveMenuItem,
  resetStoveRegistry,
  stoveMenuItems,
  stovePanelOf,
} from "./stoveRegistry.js";
import { SNACK_MENU_ITEM, SnackPanel, registerSnackStoveEntry } from "./SnackPanel.jsx";
import { SuTangFullServiceSlot } from "./SuTangFullServiceSlot.jsx";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("../../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});

const suTangInTeam = () => unlockSuTang({}, { now: 100 });

let host;
let root;

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  gameStore.setState({
    time: 24 * 3 + 10,
    inv: ["牦牛腱子肉", "贡措海盐"],
    companionState: suTangInTeam(),
    log: [],
    varTree: {
      角色: { 苏唐: { 好感度: 55 } },
      世界: {
        驻灶: {
          atStove: true,
          service: "open",
          snackStore: { 醪糟红糖羹: 3, 冰粉: SNACK_STORE_ITEM_CAP },
        },
        灶艺: { arts: { 刀法: 15, 剑法: 25, 拳掌: 25, 枪法: 25, 棍法: 25, 斧法: 25, 腿法: 25, 指爪: 25, 投掷: 25, 轻功: 25, 内功: 20 } },
      },
    },
  });
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const render = (el) => act(() => root.render(el));

describe("stoveRegistry 副厨面板位与快捷键登记", () => {
  it("固定登记 panel: snack、key: snack、label: 副厨、order: 30、hotkey: K，不占 C/S/A/W", () => {
    resetStoveRegistry();
    // 先占 C / S / A / W 模拟其他 Wave 2 面板位
    registerStoveMenuItem({ key: "cook", label: "主厨", order: 10, hotkey: "C", panel: "cook" });
    registerStoveMenuItem({ key: "serve", label: "备餐", order: 20, hotkey: "S", panel: "serve" });
    registerStoveMenuItem({ key: "almanac", label: "黄历", order: 40, hotkey: "A", panel: "almanac" });
    registerStoveMenuItem({ key: "workshop", label: "工坊", order: 50, hotkey: "W", panel: "workshop" });

    registerSnackStoveEntry();

    expect(stovePanelOf("snack")).toBe(SnackPanel);
    const snackItem = stoveMenuItems().find((m) => m.key === "snack");
    expect(snackItem).toMatchObject({
      key: "snack",
      label: "副厨",
      order: 30,
      hotkey: "K",
      panel: "snack",
    });
    expect(SNACK_MENU_ITEM.enabledOf({ view: { suTang: { present: true } } })).toBe(true);
    expect(SNACK_MENU_ITEM.enabledOf({ view: { suTang: { present: false } } })).toBe("苏唐眼下不在灶边");
  });
});

describe("SnackPanel 副厨小吃下拉面板", () => {
  const mkCtx = (overrides = {}) => ({
    view: { guests: [{ name: "老孙" }, { name: "钱小菱" }], suTang: { present: true } },
    handlers: {
      handleSnackPrepare: vi.fn(({ snackName }) => ({
        ok: true,
        snack: SU_TANG_SNACKS.find((s) => s.name === snackName) || SU_TANG_SNACKS[0],
        rolled: 3,
        added: 3,
        total: 6,
      })),
      handleSnackDistribute: vi.fn(() => ({ ok: true, taken: 1, remaining: 2 })),
      handleSnackConsume: vi.fn(() => ({ ok: true, taken: 1, remaining: 2 })),
      handleSuTangFullServicePrep: vi.fn(() => ({ ok: true, dishes: [{ name: "牦牛骨汤" }], hours: 4 })),
      handleSuTangFullServiceTrain: vi.fn(() => ({ ok: true, artKey: "刀法", before: 15, after: 18, gain: 3, hours: 2, feedthrough: [] })),
      ...overrides,
    },
  });

  it("展示 4 样小吃库库存与单样上限 12 份，支持 1d4 备小吃、分发食客与消耗", () => {
    const ctx = mkCtx();
    render(<SnackPanel ctx={ctx} onDone={vi.fn()} />);

    expect(host.textContent).toContain("共 15 份");
    expect(host.textContent).toContain("3 / 12 份");
    expect(host.textContent).toContain("12 / 12 份（已满）");

    // 冰粉已满 12 份，其备小吃按钮禁用
    const bingfenCard = host.querySelector('[data-snack="冰粉"]');
    expect(bingfenCard.querySelector('[data-action="prepare"]').disabled).toBe(true);

    // 醪糟红糖羹可备小吃、分发、消耗
    const laozaoCard = host.querySelector('[data-snack="醪糟红糖羹"]');
    act(() => laozaoCard.querySelector('[data-action="prepare"]').dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(ctx.handlers.handleSnackPrepare).toHaveBeenCalledWith({ snackName: "醪糟红糖羹" });
    expect(host.textContent).toContain("1d4 掷出 3 点");

    act(() => laozaoCard.querySelector('[data-action="distribute"]').dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(ctx.handlers.handleSnackDistribute).toHaveBeenCalledWith({ snackName: "醪糟红糖羹", count: 1, guestName: "老孙" });

    act(() => laozaoCard.querySelector('[data-action="consume"]').dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(ctx.handlers.handleSnackConsume).toHaveBeenCalledWith({ snackName: "醪糟红糖羹", count: 1 });

    // 油茶库存为 0，分发与消耗按钮禁用
    const youchaCard = host.querySelector('[data-snack="油茶"]');
    expect(youchaCard.querySelector('[data-action="distribute"]').disabled).toBe(true);
    expect(youchaCard.querySelector('[data-action="consume"]').disabled).toBe(true);
  });

  it("副厨面板内可直接触发苏唐全包两路", () => {
    const ctx = mkCtx();
    render(<SnackPanel ctx={ctx} onDone={vi.fn()} />);

    act(() => host.querySelector('[data-route="prep"]').dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(ctx.handlers.handleSuTangFullServicePrep).toHaveBeenCalledTimes(1);

    act(() => host.querySelector('[data-route="train"]').dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(ctx.handlers.handleSuTangFullServiceTrain).toHaveBeenCalledTimes(1);
  });
});

describe("SuTangFullServiceSlot 独立插槽组件（兼容主厨插槽位）", () => {
  it("好感 < 40 或苏唐不在队时两路按钮全部灰置并提示门槛", () => {
    gameStore.setState({
      varTree: { ...gameStore.getState().varTree, 角色: { 苏唐: { 好感度: 35 } } },
    });
    render(<SuTangFullServiceSlot ctx={{ handlers: {} }} onDone={vi.fn()} />);
    expect(host.textContent).toContain("好感 35 / 40 解锁");
    expect(host.querySelector('[data-route="prep"]').disabled).toBe(true);
    expect(host.querySelector('[data-route="train"]').disabled).toBe(true);

    act(() => gameStore.setState({ companionState: {} }));
    expect(host.textContent).toContain("苏唐不在灶边");
    expect(host.querySelector('[data-route="prep"]').disabled).toBe(true);
    expect(host.querySelector('[data-route="train"]').disabled).toBe(true);
  });

  it("解锁后仅提供厨中十路外艺（不含内功）并正确传参调用处理器", () => {
    const handleSuTangFullServicePrep = vi.fn(() => ({ ok: true, dishes: [{ name: "牦牛骨汤" }], hours: 4 }));
    const handleSuTangFullServiceTrain = vi.fn(() => ({
      ok: true,
      artKey: "剑法",
      before: 25,
      after: 28,
      gain: 3,
      hours: 2,
      feedthrough: [],
    }));
    render(
      <SuTangFullServiceSlot
        ctx={{ handlers: { handleSuTangFullServicePrep, handleSuTangFullServiceTrain } }}
        onDone={vi.fn()}
      />,
    );

    const artSelect = host.querySelector('select[aria-label="选择修习的十路外艺"]');
    const artOptions = [...artSelect.querySelectorAll("option")].map((o) => o.value).filter(Boolean);
    expect(artOptions).toEqual(EXTERNAL_CULINARY_ARTS);
    expect(artOptions).not.toContain("内功");

    act(() => {
      artSelect.value = "剑法";
      artSelect.dispatchEvent(new Event("change", { bubbles: true }));
    });
    act(() => host.querySelector('[data-route="train"]').dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(handleSuTangFullServiceTrain).toHaveBeenCalledWith({ artKey: "剑法" });

    act(() => host.querySelector('[data-route="prep"]').dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(handleSuTangFullServicePrep).toHaveBeenCalledWith({ maxDishes: 3, strict: false });
  });
});

describe("样式红线", () => {
  it("新增组件与样式零内联样式、零 emoji", () => {
    for (const file of [
      "src/ui/panels/kitchen/SnackPanel.jsx",
      "src/ui/panels/kitchen/SuTangFullServiceSlot.jsx",
      "src/ui/panels/kitchen/snackPanel.css",
    ]) {
      const text = readFileSync(file, "utf8");
      expect(text, file).not.toMatch(/style=\{\{/);
      expect(text, file).not.toMatch(/\p{Extended_Pictographic}/u);
    }
  });
});
