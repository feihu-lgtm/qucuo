// @vitest-environment jsdom
// 起灶外壳中栏顶条（起灶统一 W4-1）：人在灶前才出现；日常灶台熄火出灶、野炊收灶各走各的处理器。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gameStore } from "../../../store/gameStore.js";
import { KitchenCenterBar } from "./KitchenColumns.jsx";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// jsdom 下 import.meta.url 不是 file:，文案加载器改从仓库相对路径读同一份文案。
vi.mock("../../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});

let host, root;
const seed = (stove, extra = {}) => gameStore.setState({
  time: 24 * 3 + 11, inv: [{ name: "竹编蒸笼（三层）" }], char: { ...gameStore.getState().char, special: {} }, flags: [],
  room: { name: "鱼定村", npcs: [] }, innerRoomName: "老孙饭馆", companionState: {},
  varTree: { 世界: { 驻灶: stove } },
  ...extra,
});
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });
const click = (el) => act(() => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
const byText = (sel, text) => [...host.querySelectorAll(sel)].find((el) => el.textContent.includes(text));

describe("起灶外壳中栏顶条", () => {
  it("不在灶前不出顶条", () => {
    seed({});
    act(() => root.render(<KitchenCenterBar handlers={{}} />));
    expect(host.textContent).toBe("");
  });

  it("日常灶台（含旧档 active）出驻灶顶条，熄火出灶走 handleKitchenExit", () => {
    seed({ active: true, venueId: "老孙饭馆", seats: ["老孙"], district: "鱼定村", innerRoom: "老孙饭馆" });
    const handlers = { handleKitchenExit: vi.fn(), handleCampExtinguish: vi.fn() };
    act(() => root.render(<KitchenCenterBar handlers={handlers} />));
    expect(host.textContent).toContain("驻灶");
    click(byText("button", "熄火出灶"));
    expect(handlers.handleKitchenExit).toHaveBeenCalledTimes(1);
    expect(handlers.handleCampExtinguish).not.toHaveBeenCalled();
  });

  it("野炊出篝火顶条，收灶走 handleCampExtinguish", () => {
    seed({ atStove: true, service: "closed", queue: [], scene: { kind: "camp", district: "鱼定村", innerRoom: "老孙饭馆", cookwareId: "zhenglong" } });
    const handlers = { handleKitchenExit: vi.fn(), handleCampExtinguish: vi.fn() };
    act(() => root.render(<KitchenCenterBar handlers={handlers} />));
    expect(host.textContent).toContain("野炊");
    expect(host.textContent).not.toContain("熄火出灶");
    click(byText("button", "收灶"));
    expect(handlers.handleCampExtinguish).toHaveBeenCalledTimes(1);
    expect(handlers.handleKitchenExit).not.toHaveBeenCalled();
  });
});

describe("中栏顶条样式红线", () => {
  it("零内联 style", () => {
    expect(readFileSync("src/ui/panels/kitchen/KitchenColumns.jsx", "utf8")).not.toMatch(/style=\{\{/);
  });
});
