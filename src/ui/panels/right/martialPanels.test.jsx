// @vitest-environment jsdom
// 六维十二路大一统 PR D2/D4：创角页分先天/后天两组并预览开局；右栏内外功只读、可展开十八功，潜能升级按钮已删。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import StatAllocator from "../../screens/StatAllocator.jsx";
import AttributesModule from "./AttributesModule.jsx";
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
});

describe("十八功界面", () => {
  it("创角页：七维分先天、后天两组并预览开局", () => {
    const props = { special: SPECIAL, remaining: 0, onAdjust: () => {}, onRandomize: () => {}, onContinue: () => {} };
    const h = render(<StatAllocator {...props} />);
    expect([...h.querySelectorAll(".character-create-stat-group-label")].map((e) => e.textContent)).toEqual(["先天（定型）", "后天（可练）"]);
    expect(h.querySelectorAll(".character-create-stat")).toHaveLength(7);
    expect(h.querySelector(".character-create-stat-preview").textContent).toContain("体魄：开局硬功 12，距升至四·林间鸣鸠（23）还差 11 点");
  });
  it("右栏：内外功只读，没有潜能升级按钮，有「查看十八功」；读档迁移前的瞬间不显示十八功入口", () => {
    const base = { effectiveSpecialNow: SPECIAL, activeBuffs: [] };
    const c = ensureMartialV2({ special: SPECIAL, hp: [118, 118] }, { isNew: true, skills: [] }).char;
    let h = render(<AttributesModule char={c} {...base} />);
    expect(h.querySelector(".attr-train-neigong")).toBeNull();
    expect(h.querySelector(".attr-martial-trigger").textContent).toBe("查看十八功");
    act(() => root.unmount());
    h = render(<AttributesModule char={{ special: SPECIAL, neigong: 5, waigong: 5 }} {...base} />);
    expect(h.querySelector(".attr-train-neigong")).toBeNull();
    expect(h.querySelector(".attr-martial-trigger")).toBeNull();
  });
});
