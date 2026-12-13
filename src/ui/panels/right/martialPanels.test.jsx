// @vitest-environment jsdom
// 六维十一路大一统 PR D2：开关开时创角页分先天/后天两组并预览开局；右栏内外功只读、可展开十七功，不再有潜能升级按钮。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import StatAllocator from "../../screens/StatAllocator.jsx";
import AttributesModule from "./AttributesModule.jsx";
import { setMartialV2 } from "../../../domain/rules/combat/martialScale.js";
import { ensureMartialV2 } from "../../../domain/rules/combat/martialMigrateV2.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const SPECIAL = { 体魄: 6, 根骨: 5, 身法: 7, 悟性: 4, 魅力: 5, 智谋: 5, 气运: 5 };
let host;
let root;
const render = (el) => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root.render(el));
  return host;
};
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  setMartialV2(false);
});

describe("十七功界面", () => {
  it("创角页：选旧版一组七行；选新版分先天、后天两组并预览开局", () => {
    const props = { special: SPECIAL, remaining: 0, onAdjust: () => {}, onRandomize: () => {}, onContinue: () => {} };
    let h = render(<StatAllocator {...props} />);
    expect(h.querySelectorAll(".character-create-stat-group")).toHaveLength(1);
    act(() => root.unmount());
    h = render(<StatAllocator {...props} martialV2 />); // 创角时选了新版武学体系
    expect([...h.querySelectorAll(".character-create-stat-group-label")].map((e) => e.textContent)).toEqual(["先天（定型）", "后天（可练）"]);
    expect(h.querySelectorAll(".character-create-stat")).toHaveLength(7);
    expect(h.querySelector(".character-create-stat-preview").textContent).toContain("体魄：开局硬功 12，距升至四·林间鸣鸠（23）还差 11 点");
  });
  it("右栏：开时没有潜能升级按钮，七维／十七功可切换；关时照旧", () => {
    const base = { trainNeigong: () => {}, trainWaigong: () => {}, trainCost: () => 4, pot: 0, effectiveSpecialNow: SPECIAL, activeBuffs: [] };
    setMartialV2(true);
    const c = ensureMartialV2({ special: SPECIAL, hp: [118, 118] }, { isNew: true, skills: [] }).char;
    let h = render(<AttributesModule char={c} {...base} />);
    expect(h.querySelector(".attr-train-neigong")).toBeNull();
    expect([...h.querySelectorAll(".attr-face-tab")].map((e) => e.textContent)).toEqual(["七维", "十七功"]);
    act(() => root.unmount());
    setMartialV2(false);
    h = render(<AttributesModule char={{ special: SPECIAL, neigong: 5, waigong: 5 }} {...base} />);
    expect(h.querySelector(".attr-train-neigong")).not.toBeNull();
    expect(h.querySelector(".attr-face-tab")).toBeNull();
  });
});
