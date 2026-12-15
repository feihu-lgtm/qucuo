// @vitest-environment jsdom
// 起灶外壳（QZ-1.2）：人在灶前三栏换成西蜀版面，出灶原样还原；菜单灰着写原因；单键快捷不抢输入框；
// 下拉面板按登记表开合；苏唐栏只在苏唐在队时摆出来，且只收苏唐频道。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync, readdirSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gameStore } from "../../../../store/gameStore.js";
import { uiStore } from "../../../../store/uiStore.js";
import { TakeoverLeft, TakeoverRight, TakeoverCenterOverlay, useTakeoverMode } from "../../takeover/TakeoverColumns.jsx";
import { stoveKeyHandler } from "./StoveShell.jsx";
import { menuItemState, runMenuItem, StoveMobileBar, SuTangLog } from "./StoveParts.jsx";
import { openStovePanel, stoveUi } from "./stoveUi.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("../../../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});

let host, root;
const stoveTree = (extra = {}) => ({ 世界: { 驻灶: { active: true, venueId: "kitchen_laosun", seats: ["老孙"], draft: [], district: "鱼定村", innerRoom: "老孙饭馆", ...extra } } });
beforeEach(() => {
  host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host);
  stoveUi.setState({ openSlot: null });
  gameStore.setState({
    time: 24 * 3 + 11, inv: ["牦牛腱子肉"], char: { ...gameStore.getState().char, money: 37, special: {} },
    room: { name: "鱼定村", npcs: [{ name: "老孙", pursuitInnerRoom: "老孙饭馆" }] }, innerRoomName: "老孙饭馆",
    companionState: {}, log: [],
    varTree: stoveTree(),
  });
});
afterEach(() => { act(() => root.unmount()); host.remove(); uiStore.setState({ overlays: [] }); });
const render = (el) => act(() => root.render(el));
const child = <div>原栏内容</div>;

describe("三栏接管", () => {
  it("人在灶前：左栏是西蜀版面的灶房面，右栏是灶务菜单", () => {
    render(<><TakeoverLeft ctx={{ handlers: {} }}>{child}</TakeoverLeft><TakeoverRight ctx={{ handlers: {} }}>{child}</TakeoverRight></>);
    const text = host.textContent;
    for (const label of ["灶房", "菜库", "家什", "手艺", "在座食客", "灶务", "主厨", "备餐", "熄火出灶"]) expect(text).toContain(label);
    expect(text).toContain("37");
    expect(text).toContain("菜库空着");
    expect(text).not.toContain("原栏内容");
  });

  it("出灶：左右栏原样还原", () => {
    gameStore.setState({ varTree: { 世界: { 驻灶: { active: false } } } });
    render(<><TakeoverLeft ctx={{ handlers: {} }}>{child}</TakeoverLeft><TakeoverRight ctx={{ handlers: {} }}>{child}</TakeoverRight></>);
    expect(host.querySelectorAll("div").length).toBe(2);
    expect(host.textContent).toBe("原栏内容原栏内容");
  });

  it("切到「天地」「侠客」面看得见原栏", () => {
    render(<TakeoverLeft ctx={{ handlers: {} }}>{child}</TakeoverLeft>);
    const tab = [...host.querySelectorAll("[role=tab]")].find((b) => b.textContent === "天地");
    act(() => tab.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(host.textContent).toContain("原栏内容");
  });

  it("没有客人时备餐灰着并写明原因；熄火出灶走现有处理器", () => {
    gameStore.setState({ varTree: stoveTree({ seats: [] }) });
    const handleKitchenExit = vi.fn();
    render(<TakeoverRight ctx={{ handlers: { handleKitchenExit } }}>{child}</TakeoverRight>);
    const serve = [...host.querySelectorAll(".stove-menu-item")].find((b) => b.textContent.startsWith("备餐"));
    expect(serve.disabled).toBe(true);
    expect(host.textContent).toContain("眼下没有客人在座");
    const exit = [...host.querySelectorAll(".stove-menu-item")].find((b) => b.textContent.startsWith("熄火出灶"));
    act(() => exit.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(handleKitchenExit).toHaveBeenCalledTimes(1);
  });
});

describe("熄火出灶按场合分流（起灶统一 W4-1）", () => {
  it("野炊时右栏熄火出灶改调 handleCampExtinguish，地点取篝火所在", async () => {
    const { STOVE_EXIT_MENU_ITEM } = await import("./stoveCoreEntries.jsx");
    const handlers = { handleKitchenExit: vi.fn(), handleCampExtinguish: vi.fn() };
    STOVE_EXIT_MENU_ITEM.action({ handlers, view: { camp: { camping: true } } });
    expect(handlers.handleCampExtinguish).toHaveBeenCalledTimes(1);
    STOVE_EXIT_MENU_ITEM.action({ handlers, view: { camp: { camping: false } } });
    expect(handlers.handleKitchenExit).toHaveBeenCalledTimes(1);
    const { stoveShellView } = await import("../../../../store/kitchen/stoveShellView.js");
    const view = stoveShellView({ varTree: { 世界: { 驻灶: { atStove: true, service: "closed", queue: [], scene: { kind: "camp", district: "大草甸", innerRoom: null, cookwareId: "x" } } } } });
    expect(view).toMatchObject({ atStove: true, place: "大草甸", camp: { camping: true } });
  });
});

describe("菜单项与快捷键", () => {
  it("手机灶务列全菜单与禁用原因，工坊与出灶不藏在侧栏", () => {
    const items = ["主厨", "备餐", "副厨", "黄历", "工坊", "熄火出灶"].map((label, i) => ({ key: String(i), label, action: vi.fn(), ...(i === 1 ? { enabledOf: () => "眼下没有客人在座" } : {}) }));
    render(<StoveMobileBar items={items} ctx={{}} />);
    expect(host.querySelectorAll("button")).toHaveLength(6);
    expect(host.textContent).toContain("眼下没有客人在座");
    const workshop = [...host.querySelectorAll("button")].find((b) => b.textContent === "工坊");
    act(() => workshop.click());
    expect(items[4].action).toHaveBeenCalledTimes(1);
  });
  const panelItem = { key: "serve", label: "备餐", order: 1, hotkey: "X", panel: "serve" };
  const ctx = () => ({ openPanel: vi.fn(), handlers: {}, view: {} });

  it("enabledOf：true 可点，字符串是原因，false 灰着不写原因", () => {
    expect(menuItemState(panelItem, ctx())).toEqual({ enabled: true, reason: null });
    expect(menuItemState({ ...panelItem, enabledOf: () => "缺料" }, ctx())).toEqual({ enabled: false, reason: "缺料" });
    expect(menuItemState({ ...panelItem, enabledOf: () => false }, ctx())).toEqual({ enabled: false, reason: null });
    const c = ctx();
    expect(runMenuItem({ ...panelItem, enabledOf: () => "缺料" }, c)).toBe(false);
    expect(runMenuItem(panelItem, c)).toBe(true);
    expect(c.openPanel).toHaveBeenCalledWith("serve");
  });

  it("单键快捷：输入框里、修饰键、浮层开着都不响应；Esc 收起下拉", () => {
    const c = ctx();
    const onKey = stoveKeyHandler([panelItem], c);
    const key = (k, extra = {}) => ({ key: k, target: document.body, preventDefault: vi.fn(), ...extra });
    onKey(key("x", { target: document.createElement("input") }));
    onKey(key("x", { ctrlKey: true }));
    uiStore.setState({ overlays: ["settings"] });
    onKey(key("x"));
    expect(c.openPanel).not.toHaveBeenCalled();
    uiStore.setState({ overlays: [] });
    const e = key("x");
    onKey(e);
    expect(c.openPanel).toHaveBeenCalledWith("serve");
    expect(e.preventDefault).toHaveBeenCalled();
    stoveUi.setState({ openSlot: "serve" });
    onKey(key("Escape"));
    expect(stoveUi.getState().openSlot).toBe(null);
  });
});

describe("中栏下拉", () => {
  it("开着备餐时盖出面板，点返回收起", () => {
    render(<TakeoverCenterOverlay ctx={{ handlers: {} }} />);
    expect(host.textContent).toBe("");
    act(() => openStovePanel("serve"));
    expect(host.querySelector(".stove-dropdown")).toBeTruthy();
    expect(host.textContent).toContain("备餐");
    const back = [...host.querySelectorAll("button")].find((b) => b.textContent === "返回");
    act(() => back.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(host.querySelector(".stove-dropdown")).toBe(null);
  });
});

describe("苏唐栏", () => {
  function Probe() {
    const mode = useTakeoverMode("FeedAside");
    return <span>{mode ? mode.id : "无旁栏"}</span>;
  }

  it("苏唐不在队：正文独占；在队：苏唐栏摆出来", () => {
    render(<Probe />);
    expect(host.textContent).toBe("无旁栏");
    act(() => gameStore.setState({ companionState: { suTang: { unlocked: true, data: { name: "苏唐" } } } }));
    expect(host.textContent).toBe("stove-sutang");
    act(() => gameStore.setState({ companionState: { suTang: { unlocked: true, data: { name: "苏唐" }, stationed: "鱼定村" } } }));
    expect(host.textContent).toBe("无旁栏");
  });

  it("只收苏唐频道的日志", () => {
    gameStore.setState({ log: [{ t: "desc", text: "正文一句" }, { t: "desc", channel: "sutang", text: "苏唐批一句" }] });
    render(<SuTangLog />);
    expect(host.textContent).toContain("苏唐批一句");
    expect(host.textContent).not.toContain("正文一句");
  });
});

describe("样式红线", () => {
  it("起灶外壳的文件零内联样式、零 emoji；中栏正文外包了并排与下拉的容器", () => {
    const dir = "src/ui/panels/kitchen/stove";
    for (const name of readdirSync(dir).filter((n) => /\.(jsx|js|css)$/.test(n) && !n.includes(".test."))) {
      const text = readFileSync(`${dir}/${name}`, "utf8");
      expect(text, name).not.toMatch(/style=\{\{/);
      expect(text, name).not.toMatch(/\p{Extended_Pictographic}/u);
    }
    const center = readFileSync("src/ui/panels/CenterPanel.jsx", "utf8");
    expect(center).toContain("takeover-feed-wrap");
    expect(center).toContain("<TakeoverCenterOverlay");
    expect(center).toContain("excludeChannel=");
  });
});
