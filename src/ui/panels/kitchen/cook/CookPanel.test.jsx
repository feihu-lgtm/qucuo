// @vitest-environment jsdom
// 起灶统一 W2-1（QZ-2.3 + QZ-2.4）主厨下拉面板：登记表（key cook / 主厨 / 10 / C / cook），面板自上而下的版面，
// 开火交给 handleCookFire（拒了面板不关、过了收起），扩展插槽，菜库三用法，输入框直接备料。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { existsSync, readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gameStore } from "../../../../store/gameStore.js";
import { sessionUiStore } from "../../../../store/sessionUiStore.js";
import { unlockSuTang } from "../../../../domain/rules/companion/companionAnimals.js";
import { createInputKeyHandler } from "../../../../app/hooks/useGameUi.js";
import { resetStoveRegistry, stoveMenuItems, stovePanelOf } from "../stoveRegistry.js";
import { stoveUi } from "../stove/stoveUi.js";
import { COOK_MENU_ITEM, CookPanel, registerCookStoveEntries } from "./CookPanel.jsx";
import { cookDraft } from "./cookDraft.js";
import { COOK_PANEL_SLOTS, cookPanelExtensionsOf, registerCookPanelExtension, resetCookPanelExtensions } from "./cookPanelExtensions.js";
import { cookTextRouter } from "./cookInputRoute.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("../../../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});

let host, root;
const prep = (patch = {}) => gameStore.setState({
  time: 10 * 24 + 8, flags: [], log: [], room: { name: "鱼定村", npcs: [] }, innerRoomName: "老孙饭馆", companionState: {},
  char: { ...gameStore.getState().char, hp: [50, 100], money: 5, special: { 体魄: 5, 身法: 5, 根骨: 5, 悟性: 5 } },
  inv: [{ name: "雅江嫩豆腐" }, { name: "牦牛腱子肉" }, { name: "贡措海盐" }],
  varTree: { 角色: {}, 世界: { 灶艺: {}, 驻灶: { atStove: true, district: "鱼定村", innerRoom: "老孙饭馆", venueId: "laosun" } } },
  ...patch,
});
beforeEach(() => {
  host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host);
  cookDraft.getState().reset();
  stoveUi.setState({ openSlot: null });
  prep();
});
afterEach(() => { act(() => root.unmount()); host.remove(); resetCookPanelExtensions(); sessionUiStore.setState({ stoveTextRouter: null }); });

const render = (el) => act(() => root.render(el));
const click = (el) => act(() => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
const btn = (text) => [...host.querySelectorAll("button")].find((b) => b.textContent.trim() === text);
const btnStarts = (text) => [...host.querySelectorAll("button")].find((b) => b.textContent.startsWith(text));

describe("登记", () => {
  it("主厨菜单项固定 key cook、主厨、10、C、面板位 cook；面板登记到 cook 位；输入路由同时挂上", () => {
    resetStoveRegistry();
    registerCookStoveEntries();
    expect(COOK_MENU_ITEM).toEqual({ key: "cook", label: "主厨", order: 10, hotkey: "C", panel: "cook" });
    expect(stoveMenuItems().find((i) => i.key === "cook")).toEqual(COOK_MENU_ITEM);
    expect(stovePanelOf("cook")).toBe(CookPanel);
    expect(["S", "K", "A", "W"]).not.toContain(COOK_MENU_ITEM.hotkey);
    expect(sessionUiStore.getState().stoveTextRouter).toBe(cookTextRouter);
  });
  it("外壳自动发现主厨登记，过渡登记表已整文件退场", async () => {
    const { STOVE_REGISTRARS } = await import("../stove/StoveShell.jsx");
    expect(STOVE_REGISTRARS.find((r) => r.name === "registerCookStoveEntries")?.register).toBe(registerCookStoveEntries);
    expect(existsSync("src/ui/panels/kitchen/stove/interimEntries.jsx")).toBe(false);
  });
  it("中栏顶条、下拉面板、手机行动条拿各线合并后的处理器（主厨、副厨面板才接得上 handleCookFire 等）", () => {
    const center = readFileSync("src/ui/panels/CenterPanel.jsx", "utf8");
    expect(center).toContain("useKitchenLineHandlers(buildingHandlers)");
    for (const part of ["TakeoverCenterBar", "TakeoverCenterOverlay", "TakeoverMobileBar"]) {
      expect(center).toContain(`<${part} ctx={{ handlers: stoveHandlers }} />`);
    }
  });
  it("面板零内联样式、零 emoji", () => {
    const src = readFileSync("src/ui/panels/kitchen/cook/CookPanel.jsx", "utf8");
    expect(src).not.toMatch(/style=\{\{/);
    expect(src).not.toMatch(/\p{Extended_Pictographic}/u);
  });
});

describe("面板版面与下料", () => {
  it("自上而下：料槽、可用材料、技法、炊具、味型、打算、判定行、按钮、菜库", () => {
    render(<CookPanel ctx={{ handlers: {} }} onDone={vi.fn()} />);
    const t = host.textContent;
    const order = ["料槽", "可用材料", "技法", "炊具", "味型", "做法备注（怎么下料、怎么动手，至多二百字）", "等你下料", "开火", "清空", "返回", "菜库"].map((s) => t.indexOf(s));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(btn("开火").disabled).toBe(true);
  });
  it("点材料进空槽、点槽取回；未学会的技法灰着；缺核心调料的味型灰着写缺料", () => {
    render(<CookPanel ctx={{ handlers: {} }} onDone={vi.fn()} />);
    click(btnStarts("牦牛腱子肉"));
    expect(cookDraft.getState().slots[0]).toBe("牦牛腱子肉");
    expect(host.textContent).toContain("妙手偶得 · 灶神来起名");
    click(btnStarts("贡措海盐"));
    expect(host.textContent).toContain("可烹 · 牦牛骨汤");
    click(host.querySelector(".ckp-slot[data-filled=true]"));
    expect(cookDraft.getState().slots[0]).toBeNull();
    expect(btnStarts("爆").disabled).toBe(true);
    expect(btnStarts("麻辣").disabled).toBe(true);
    expect(btnStarts("麻辣").textContent).toContain("缺料");
  });
  it("标签条只显示这一类，再点取消", () => {
    render(<CookPanel ctx={{ handlers: {} }} onDone={vi.fn()} />);
    click(btn("肉"));
    expect([...host.querySelectorAll(".ckp-mat-name")].map((n) => n.textContent)).toEqual(["牦牛腱子肉"]);
    click(btn("肉"));
    expect(host.querySelectorAll(".ckp-mat").length).toBe(3);
  });
  it("菜谱一键备料，连技法与炊具一并选好；缺料写出具体名字", () => {
    render(<CookPanel ctx={{ handlers: {} }} onDone={vi.fn()} />);
    click(btnStarts("牦牛骨汤"));
    expect(cookDraft.getState()).toMatchObject({ slots: ["牦牛腱子肉", "贡措海盐", null, null, null], techniqueId: "炖" });
    click(host.querySelector('input[type="checkbox"]'));
    const recipe = btnStarts("松茸炖雪鸡");
    expect(recipe.disabled).toBe(true);
    expect(recipe.textContent).toContain("熊山松茸");
  });
  it("库存变化清掉失效料槽后，下次点料使用屏幕上的空槽", () => {
    cookDraft.getState().set({ slots: ["牦牛腱子肉", null, null, null, null] });
    render(<CookPanel ctx={{ handlers: {} }} onDone={vi.fn()} />);
    act(() => gameStore.setState({ inv: [{ name: "雅江嫩豆腐" }] }));
    click(btnStarts("雅江嫩豆腐"));
    expect(cookDraft.getState().slots).toEqual(["雅江嫩豆腐", null, null, null, null]);
  });
});

describe("开火", () => {
  it("出锅前显示掌火状态，失败保留原料并可重试，不会提前清空或关面板", async () => {
    let finish;
    const completion = new Promise((resolve) => { finish = resolve; });
    const onDone = vi.fn();
    cookDraft.getState().set({ slots: ["雅江嫩豆腐", null, null, null, null] });
    render(<CookPanel ctx={{ handlers: { handleCookFire: () => ({ ok: true, completion }) } }} onDone={onDone} />);
    click(btn("开火"));
    expect(btn("掌火中…").disabled).toBe(true);
    expect(cookDraft.getState().slots[0]).toBe("雅江嫩豆腐");
    await act(async () => { finish({ ok: false }); await completion; });
    expect(host.textContent).toContain("食材还在，可直接重试");
    expect(cookDraft.getState().slots[0]).toBe("雅江嫩豆腐");
    expect(btn("开火").disabled).toBe(false);
    expect(onDone).not.toHaveBeenCalled();
  });
  it("出锅成功才清空原料，留在主厨报菜并可直接去备餐", async () => {
    const completion = Promise.resolve({ ok: true, dish: { name: "炖豆腐" } });
    cookDraft.getState().set({ slots: ["雅江嫩豆腐", null, null, null, null] });
    render(<CookPanel ctx={{ handlers: { handleCookFire: () => ({ ok: true, completion }) } }} onDone={vi.fn()} />);
    await act(async () => { btn("开火").click(); await completion; });
    expect(cookDraft.getState().slots.every((s) => s == null)).toBe(true);
    expect(host.textContent).toContain("已出锅 · 炖豆腐");
  });
  it("预裁拒了：警告行写原因，面板不关，料还在槽里", () => {
    const onDone = vi.fn();
    const handleCookFire = vi.fn(() => ({ ok: false, refuse: "背包里没有雅江嫩豆腐。" }));
    cookDraft.getState().set({ slots: ["雅江嫩豆腐", null, null, null, null] });
    render(<CookPanel ctx={{ handlers: { handleCookFire } }} onDone={onDone} />);
    click(btn("开火"));
    expect(host.querySelector(".ckp-warn").textContent).toBe("背包里没有雅江嫩豆腐。");
    expect(onDone).not.toHaveBeenCalled();
    expect(cookDraft.getState().slots[0]).toBe("雅江嫩豆腐");
  });
  it("过了：草稿交给处理器，料槽清空，面板收起", () => {
    const onDone = vi.fn();
    const handleCookFire = vi.fn(() => ({ ok: true }));
    cookDraft.getState().set({ slots: ["雅江嫩豆腐", null, null, null, null], intent: "嫩一点" });
    render(<CookPanel ctx={{ handlers: { handleCookFire } }} onDone={onDone} />);
    click(btn("开火"));
    expect(handleCookFire).toHaveBeenCalledWith({ slots: ["雅江嫩豆腐", null, null, null, null], techniqueId: "炖", cookwareId: null, flavorId: null, intent: "嫩一点" });
    expect(onDone).toHaveBeenCalled();
    expect(cookDraft.getState().slots.every((s) => s == null)).toBe(true);
  });
  it("没接上处理器时不静默：警告行写明", () => {
    cookDraft.getState().set({ slots: ["雅江嫩豆腐", null, null, null, null] });
    render(<CookPanel ctx={{ handlers: {} }} onDone={vi.fn()} />);
    click(btn("开火"));
    expect(host.querySelector(".ckp-warn")).toBeTruthy();
  });
});

describe("扩展插槽", () => {
  it("别的线登记进 actions/footer 即画，收到 ctx/onDone/model/draft；visibleOf 为假不画", () => {
    expect(COOK_PANEL_SLOTS).toEqual(["actions", "footer"]);
    const seen = vi.fn();
    const Probe = (props) => { seen(props); return <button type="button">探针</button>; };
    registerCookPanelExtension({ key: "probe", slot: "actions", Component: Probe });
    registerCookPanelExtension({ key: "hidden", slot: "footer", Component: () => <span>藏着</span>, visibleOf: () => false });
    const ctx = { handlers: {} };
    render(<CookPanel ctx={ctx} onDone={vi.fn()} />);
    expect(btn("探针")).toBeTruthy();
    expect(host.textContent).not.toContain("藏着");
    expect(seen.mock.calls[0][0]).toMatchObject({ ctx, draft: { techniqueId: "炖" } });
    expect(seen.mock.calls[0][0].model.slots).toHaveLength(5);
    expect(() => registerCookPanelExtension({ key: "x", slot: "nowhere", Component: Probe })).toThrow();
    expect(cookPanelExtensionsOf("footer", {})).toEqual([]);
  });
  it("苏唐全包：苏唐在队且好感过 40 才出现在主厨面板", () => {
    registerCookStoveEntries();
    render(<CookPanel ctx={{ handlers: {} }} onDone={vi.fn()} />);
    expect(host.textContent).not.toContain("苏唐全包");
    act(() => prep({ companionState: unlockSuTang({}, { now: 100 }), varTree: { 角色: { 苏唐: { 好感度: 55 } }, 世界: { 灶艺: {}, 驻灶: { atStove: true } } } }));
    expect(host.textContent).toContain("苏唐全包");
  });
});

describe("菜库", () => {
  it("列出菜与份数，吃一份/分赠/打包交给 handleCookDishUse，分赠对象是在座客人", () => {
    const handleCookDishUse = vi.fn(() => ({ ok: true }));
    prep({ varTree: { 角色: {}, 世界: { 灶艺: {}, 驻灶: { atStove: true, dishStore: [{ seq: 3, name: "炖豆腐", materials: ["雅江嫩豆腐"], techniqueId: "炖", portions: 2, by: "苏唐" }] } } } });
    render(<CookPanel ctx={{ handlers: { handleCookDishUse } }} onDone={vi.fn()} />);
    expect(host.textContent).toContain("1 / 8 样");
    expect(host.textContent).toContain("苏唐做");
    click(btn("吃一份"));
    expect(handleCookDishUse).toHaveBeenCalledWith(3, "eat", { target: null });
    expect(btn("分赠").disabled).toBe(true);
    click(btn("打包"));
    expect(handleCookDishUse).toHaveBeenLastCalledWith(3, "pack", { target: null });
  });
});

describe("输入框直接备料", () => {
  it("人在灶前说要做菜：草稿填好、主厨面板打开、不跑回合", () => {
    expect(cookTextRouter("炒个雅江嫩豆腐")).toEqual({ handled: true });
    expect(stoveUi.getState().openSlot).toBe("cook");
    expect(cookDraft.getState()).toMatchObject({ techniqueId: "炒", intent: "炒个雅江嫩豆腐" });
    expect(cookDraft.getState().slots[0]).toBe("雅江嫩豆腐");
    expect(gameStore.getState().log).toEqual([]);
  });
  it("闲话、人不在灶前都不拦", () => {
    expect(cookTextRouter("老孙你好")).toBeNull();
    prep({ varTree: { 世界: { 驻灶: { atStove: false } } } });
    expect(cookTextRouter("炒个雅江嫩豆腐")).toBeNull();
    expect(stoveUi.getState().openSlot).toBeNull();
  });
  it("主输入栏：灶上路由 handled 只清输入框；路由出错照常走回合", () => {
    const make = (input) => {
      const act2 = vi.fn();
      const setInput = vi.fn();
      const h = createInputKeyHandler({
        composingRef: { current: false }, interactMode: "action", sendPigeonLetter: vi.fn(), pigeonTarget: null, input, act: act2,
        cmdHistory: [], histIdx: -1, setHistIdx: vi.fn(), setInput,
      });
      return { act2, setInput, submit: h.submit };
    };
    sessionUiStore.setState({ stoveTextRouter: cookTextRouter });
    const hit = make("炖个雅江嫩豆腐");
    hit.submit();
    expect(hit.act2).not.toHaveBeenCalled();
    expect(hit.setInput).toHaveBeenCalledWith("");
    const chat = make("老孙你好");
    chat.submit();
    expect(chat.act2).toHaveBeenCalledWith("老孙你好");
    sessionUiStore.setState({ stoveTextRouter: () => { throw new Error("x"); } });
    const broken = make("炖个雅江嫩豆腐");
    broken.submit();
    expect(broken.act2).toHaveBeenCalledWith("炖个雅江嫩豆腐");
  });
});
