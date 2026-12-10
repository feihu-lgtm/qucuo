// @vitest-environment jsdom
// 野炊起灶条（起灶统一 W4-1）：没入口不出条；能起灶时点按钮带上挑中的锅；灶前已有火时灰着写原因；
// 门面接实：野外背着能野炊的锅才出条。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CampStoveBarView } from "./CampStoveBar.jsx";
import { campStoveEntryView } from "../../../store/kitchen/campView.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// jsdom 下 import.meta.url 不是 file:，文案加载器改从仓库相对路径读同一份文案。
vi.mock("../../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});

let host, root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });
const click = (el) => act(() => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
const ENTRY = {
  label: "起灶", enabled: true, reason: null, place: "大草甸",
  cookware: [{ id: "kaojia", name: "跑马会炭烤架" }, { id: "zhenglong", name: "竹编蒸笼（三层）" }],
};

describe("野炊起灶条", () => {
  it("没有入口不出条", () => {
    act(() => root.render(<CampStoveBarView entry={null} onLight={vi.fn()} />));
    expect(host.textContent).toBe("");
  });
  it("多口锅可挑，起灶带上挑中的锅", () => {
    const onLight = vi.fn();
    act(() => root.render(<CampStoveBarView entry={ENTRY} onLight={onLight} />));
    expect(host.textContent).toContain("大草甸");
    const sel = host.querySelector('select[aria-label="架哪口锅"]');
    act(() => { sel.value = "zhenglong"; sel.dispatchEvent(new Event("change", { bubbles: true })); });
    click([...host.querySelectorAll("button")].find((b) => b.textContent === "起灶"));
    expect(onLight).toHaveBeenCalledWith({ cookwareId: "zhenglong" });
  });
  it("点不了时灰着并写明原因", () => {
    act(() => root.render(<CampStoveBarView entry={{ ...ENTRY, enabled: false, reason: "铺子还挂着牌" }} onLight={vi.fn()} />));
    expect(host.textContent).toContain("铺子还挂着牌");
    expect([...host.querySelectorAll("button")].find((b) => b.textContent === "起灶").disabled).toBe(true);
  });
  it("门面接实：野外背着能野炊的锅才有入口，起了灶就收起", () => {
    const wild = { room: { name: "大草甸" }, innerRoomName: null, inv: [{ name: "跑马会炭烤架" }], varTree: {} };
    expect(campStoveEntryView(wild)).toMatchObject({ label: "起灶", enabled: true });
    expect(campStoveEntryView({ ...wild, inv: [] })).toBeNull();
    expect(campStoveEntryView({ ...wild, varTree: { 世界: { 驻灶: { atStove: true, scene: { kind: "camp" } } } } })).toBeNull();
  });
  it("中栏挂了起灶条并接 handleCampLight；零内联 style", () => {
    expect(readFileSync("src/ui/panels/CenterPanel.jsx", "utf8")).toContain("<CampStoveBar onLight={stoveHandlers.handleCampLight} />");
    expect(readFileSync("src/ui/panels/kitchen/CampStoveBar.jsx", "utf8")).not.toMatch(/style=\{\{/);
  });
});
