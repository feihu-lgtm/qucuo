// @vitest-environment jsdom
// MAIL-1 任务栏行程：顶部分组至多 3 条与「见行程」、行程页签完整列表与色调、任务 / 行程页签切换；样式红线。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ItineraryList, ItineraryTop } from "./ItineraryParts.jsx";
import { itineraryView } from "../../../store/itineraryView.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const T = 100;
const rdv = (id, extra = {}) => ({ id, npcName: id, district: "锦官城", arriveAt: T + 10, leaveAt: T + 34, status: "pending", ...extra });
const view = (list) => itineraryView({ time: T, room: { name: "鱼定村" }, varTree: { 世界: { 约会: list } } });

let host, root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

describe("行程组件", () => {
  it("顶部分组：人在等的在前、带色调与时辰；超出 3 条给「见行程」", () => {
    const onShowAll = vi.fn();
    const v = view([rdv("苏唐", { status: "arrived", arriveAt: T - 1 }), rdv("甲"), rdv("乙"), rdv("丙", { arriveAt: T + 16 })]);
    act(() => root.render(<ItineraryTop view={v} onShowAll={onShowAll} />));
    const rows = [...host.querySelectorAll(".itin-row")];
    expect(rows).toHaveLength(3);
    expect(rows[0].dataset.tone).toBe("late");
    expect(rows[0].textContent).toContain("再不去就误了");
    expect(rows[1].textContent).toContain("还有 5 时辰"); // 10 格 = 5 时辰
    act(() => host.querySelector(".itin-more").click());
    expect(onShowAll).toHaveBeenCalled();
  });
  it("没有待赴约：顶部分组不渲染；行程页签给空提示", () => {
    act(() => root.render(<ItineraryTop view={view([])} />));
    expect(host.innerHTML).toBe("");
    act(() => root.render(<ItineraryList view={view([])} />));
    expect(host.textContent).toContain("眼下没有约下的行程");
  });
  it("行程页签：邀约会面标种类与地点", () => {
    act(() => root.render(<ItineraryList view={view([rdv("苏唐", { kind: "invite", inner: "灶房", district: "鱼定村" })])} />));
    expect(host.textContent).toContain("邀约会面");
    expect(host.textContent).toContain("鱼定村·灶房");
  });
});

describe("样式红线", () => {
  it("零内联 style、零 emoji、圆角 0/2px、无裸色值", () => {
    for (const f of ["ItineraryParts.jsx", "itinerary.css"]) {
      const text = readFileSync(`src/ui/screens/itinerary/${f}`, "utf8");
      expect(text).not.toMatch(/style=\{\{/);
      expect(text).not.toMatch(/\p{Extended_Pictographic}/u);
      for (const m of text.matchAll(/border-radius:\s*([^;]+);/g)) expect(["0", "2px"]).toContain(m[1].trim());
      expect(text).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    }
  });
});
