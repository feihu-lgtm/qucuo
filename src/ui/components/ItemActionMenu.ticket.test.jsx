// @vitest-environment jsdom
// 「女眷一次卡」主动使用在物品详情里：点「主动使用」选人，备下卡（不当场烧，不替玩家说话）。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gameStore } from "../../store/gameStore.js";
import { sessionUiStore } from "../../store/sessionUiStore.js";

vi.mock("../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});
const { default: ItemActionMenu } = await import("./ItemActionMenu.jsx");
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host; let root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); sessionUiStore.setState({ ticketArmed: false }); });

describe("女眷一次卡·主动使用", () => {
  it("卡的详情里有「主动使用」，选人后备下卡；随行同伴也在名单里，灵兽不在", () => {
    act(() => gameStore.setState({ companionState: { imported_元朵朵: { unlocked: true, label: "元朵朵", data: { name: "元朵朵", brief: "锦官元家千金" } } } }));
    const closed = [];
    act(() => root.render(<ItemActionMenu item={{ name: "女眷一次卡·不可拒绝", category: "misc" }} roomNpcs={[{ name: "苏唐" }, { name: "大公鸡", beast: true }]}
      onClose={() => closed.push(1)} onInspect={() => {}} onConsume={() => {}} onGive={() => {}} onSell={() => {}} />));
    const use = [...document.querySelectorAll(".mobile-action-choice")].find((n) => n.textContent.includes("主动使用"));
    expect(use).toBeTruthy();
    act(() => use.click());
    const rows = [...document.querySelectorAll(".item-target-row")].map((n) => n.textContent);
    expect(rows.some((t) => t.includes("苏唐"))).toBe(true);
    expect(rows.some((t) => t.includes("元朵朵"))).toBe(true);
    expect(rows.some((t) => t.includes("大公鸡"))).toBe(false);
    act(() => [...document.querySelectorAll(".item-target-row")].find((n) => n.textContent.includes("元朵朵")).click());
    expect(sessionUiStore.getState().ticketArmed).toBe("元朵朵");
    expect(closed.length).toBe(1);
  });
  it("别的物品没有「主动使用」", () => {
    act(() => root.render(<ItemActionMenu item={{ name: "粗布衣", category: "misc" }} roomNpcs={[]} onClose={() => {}} onInspect={() => {}} onConsume={() => {}} onGive={() => {}} onSell={() => {}} />));
    expect(document.body.textContent).not.toContain("主动使用");
  });
});
