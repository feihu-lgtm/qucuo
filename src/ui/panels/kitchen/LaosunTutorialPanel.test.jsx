// @vitest-environment jsdom
// 起灶统一 W3-5（QZ-6.4）老孙学灶帖：入灶前灶房面板与灶上右栏附卡两处显示；外壳登记改为自动发现。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gameStore } from "../../../store/gameStore.js";
import { laosunTutorialView } from "../../../store/kitchen/borrowView.js";
import { LAOSUN_TUTORIAL_ASIDE, LaosunTutorialAside, LaosunTutorialCard, LaosunTutorialLead, registerLaosunTutorialEntry } from "./LaosunTutorialPanel.jsx";
import { resetStoveRegistry, stoveAsides } from "./stoveRegistry.js";
import { STOVE_REGISTRARS, collectStoveRegistrars } from "./stove/StoveShell.jsx";
import { registerStoveCoreEntries } from "./stove/stoveCoreEntries.jsx";
import { registerShareKitchenAside } from "./ShareKitchenPanel.jsx";
import { registerServePanel } from "./ServePanel.jsx";
import { registerSnackStoveEntry } from "./SnackPanel.jsx";
import { registerWorkshopStoveEntry } from "./WorkshopPanel.jsx";
import { registerAlmanacEntry } from "./AlmanacPanel.jsx";
import { registerCookStoveEntries } from "./cook/CookPanel.jsx";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("../../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});

let host, root;
const base = (inner, 世界 = {}) => ({
  time: 30, room: { name: "鱼定村", npcs: [{ name: "老孙" }] }, innerRoomName: inner,
  varTree: { 世界: { 驻灶: { atStove: false }, ...世界 } },
});
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });
const render = (el) => act(() => root.render(el));
const buttons = () => [...host.querySelectorAll("button")].map((b) => b.textContent);

describe("灶前帖", () => {
  it("没开始：在饭馆里摆出拜灶学艺，点了走处理器", () => {
    const accept = vi.fn();
    render(<LaosunTutorialCard view={laosunTutorialView(base("老孙饭馆·灶房"))} handlers={{ handleLaosunTutorialAccept: accept }} />);
    expect(host.textContent).toContain("跟老孙学灶");
    act(() => host.querySelector("button").click());
    expect(accept).toHaveBeenCalledTimes(1);
  });

  it("学灶途中：四步帖标出已过与眼下，带指点，可暂且搁下", () => {
    const skip = vi.fn();
    const view = laosunTutorialView(base("老孙饭馆·灶房", { 借灶: { tutorial: { status: "active", step: "serve" } } }));
    render(<LaosunTutorialCard view={view} handlers={{ handleLaosunTutorialSkip: skip }} />);
    const items = [...host.querySelectorAll("li")].map((li) => [li.dataset.state, li.textContent]);
    expect(items).toEqual([["done", "起灶 · 已过"], ["done", "做一道 · 已过"], ["current", "上一道 · 眼下"], ["todo", "收功离灶"]]);
    expect(host.textContent).toContain("备餐");
    act(() => [...host.querySelectorAll("button")].find((b) => b.textContent === "暂且搁下").click());
    expect(skip).toHaveBeenCalledTimes(1);
  });

  it("搁下后：改成接着学；出了师或不在饭馆就收起", () => {
    render(<LaosunTutorialCard view={laosunTutorialView(base("老孙饭馆", { 借灶: { tutorial: { status: "skipped", step: "cook" } } }))} handlers={{}} />);
    expect(buttons()).toEqual(["接着跟老孙学"]);
    expect(host.textContent).toContain("搁在做一道");
    render(<LaosunTutorialCard view={laosunTutorialView(base("老孙饭馆", { 借灶: { tutorial: { status: "done" } } }))} handlers={{}} />);
    expect(host.innerHTML).toBe("");
    render(<LaosunTutorialCard view={laosunTutorialView(base("村口"))} handlers={{}} />);
    expect(host.innerHTML).toBe("");
  });

  it("入灶前只在老孙后厨灶房的面板里摆；别家灶不摆", () => {
    gameStore.setState(base("老孙饭馆·灶房"));
    render(<LaosunTutorialLead building={{ id: "kitchen_laosun" }} handlers={{}} />);
    expect(host.textContent).toContain("拜灶学艺");
    render(<LaosunTutorialLead building={{ id: "kitchen_xibian" }} handlers={{}} />);
    expect(host.innerHTML).toBe("");
  });

  it("灶上右栏附卡读外壳给的 handlers", () => {
    gameStore.setState(base("老孙饭馆·灶房", { 借灶: { tutorial: { status: "active", step: "cook" } } }));
    render(<LaosunTutorialAside ctx={{ handlers: {} }} />);
    expect(host.textContent).toContain("学灶帖");
  });
});

describe("外壳登记自动发现", () => {
  it("全部按路径排序（过渡登记已退场）；老孙学灶帖登记成右栏附卡", () => {
    expect(STOVE_REGISTRARS.map((r) => r.name)).toEqual([
      "registerAlmanacEntry",
      "registerLaosunTutorialEntry",
      "registerServePanel",
      "registerShareKitchenAside",
      "registerSnackStoveEntry",
      "registerWorkshopStoveEntry",
      "registerCookStoveEntries",
      "registerStoveCoreEntries",
    ]);
    const byName = Object.fromEntries(STOVE_REGISTRARS.map((r) => [r.name, r.register]));
    expect(byName).toMatchObject({
      registerAlmanacEntry, registerLaosunTutorialEntry, registerServePanel, registerShareKitchenAside,
      registerSnackStoveEntry, registerWorkshopStoveEntry, registerCookStoveEntries, registerStoveCoreEntries,
    });
    resetStoveRegistry();
    registerLaosunTutorialEntry();
    expect(stoveAsides().map((a) => [a.key, a.order])).toEqual([[LAOSUN_TUTORIAL_ASIDE.key, LAOSUN_TUTORIAL_ASIDE.order]]);
  });

  it("纯排序：只认 register 开头的零参导出，带参的直接报错", () => {
    const one = () => {};
    const list = collectStoveRegistrars({
      "../ZPanel.jsx": { registerZ: one, ZPanel: one, helper: one },
      "./coreEntries.jsx": { registerCore: one },
      "../APanel.jsx": { registerA: one },
    });
    expect(list.map((r) => r.name)).toEqual(["registerA", "registerZ", "registerCore"]);
    expect(() => collectStoveRegistrars({ "../BadPanel.jsx": { registerBad: (x) => x } })).toThrow("零参");
  });
});
