// @vitest-environment jsdom
// MAIL-1 行程（右栏独立一面）：完整列表与色调、每条点开看详情（约会写信、盛事就地进去）；样式红线。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ItineraryList } from "./ItineraryParts.jsx";
import { sessionUiStore } from "../../../store/sessionUiStore.js";
import { itineraryView } from "../../../store/itineraryView.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const T = 100;
const rdv = (id, extra = {}) => ({ id, npcName: id, district: "锦官城", arriveAt: T + 10, leaveAt: T + 34, status: "pending", ...extra });
const view = (list) => itineraryView({ time: T, room: { name: "鱼定村" }, varTree: { 世界: { 约会: list } } });

let host, root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

describe("行程组件", () => {
  it("完整列表：人在等的在前、带色调与时辰小注；没有行程给空提示", () => {
    const v = view([rdv("甲"), rdv("苏唐", { status: "arrived", arriveAt: T - 1 })]);
    act(() => root.render(<ItineraryList view={v} />));
    const rows = [...host.querySelectorAll(".itin-row")];
    expect(rows[0].dataset.tone).toBe("late");
    expect(rows[0].textContent).toContain("再不去就误了");
    expect(rows[1].textContent).toContain("还有 5 时辰"); // 10 格 = 5 时辰
    act(() => root.render(<ItineraryList view={view([])} />));
    expect(host.textContent).toContain("眼下没有约下的行程");
  });

  it("点开一条看详情：何人、何处、时辰、事由、来由，再点收起；写信按钮转到书信", () => {
    const v = view([rdv("苏唐", { origin: "letter", agenda: { label: "托付", text: "带一包川椒回来" } })]);
    act(() => root.render(<ItineraryList view={v} />));
    expect(host.querySelector(".itin-detail")).toBeNull();
    act(() => host.querySelector(".itin-row").click());
    const detail = host.querySelector(".itin-detail").textContent;
    for (const word of ["何人", "苏唐", "锦官城", "时辰", "托付：带一包川椒回来", "对方来信里约下的"]) expect(detail).toContain(word);
    act(() => [...host.querySelectorAll(".itin-detail-btn")].find((b) => b.textContent.includes("写信")).click());
    expect(sessionUiStore.getState().centerView).toBe("letters");
    expect(sessionUiStore.getState().letterContact).toBe("苏唐");
    act(() => host.querySelector(".itin-row").click());
    expect(host.querySelector(".itin-detail")).toBeNull();
  });

  it("盛事：写主家名、内层房与缘由，来由写谁来信；远处不写「人在等」只给托人捎礼，走到会场门前才给「进去」按钮", () => {
    const ceremonies = (room, innerRoomName = null) => itineraryView({ time: T, room: { name: room }, innerRoomName, varTree: { 世界: {
      约会: [{ id: "inv", npcName: "卓玛", ceremonyId: "shou_1", status: "pending" }],
      盛事: {
        shou_1: { kind: "ceremony", status: "running", startHour: 96, cast: { kind: "shou", district: "雅江", protagonist: "老道士", guests: ["甲", "乙"] }, clock: { stageStartHour: 96 } },
      } } } });
    const sent = [];
    act(() => root.render(<ItineraryList view={ceremonies("鱼定村")} onRegards={(id) => sent.push(id)} />));
    expect(host.querySelector(".itin-who").textContent).toBe("老道士的寿宴");
    expect(host.textContent).not.toContain("人在等");
    act(() => host.querySelector(".itin-row").click());
    expect(host.textContent).toContain("甲、乙");
    expect(host.textContent).toContain("雅江·伏龙观");
    expect(host.textContent).toContain("老道士做寿");
    expect(host.textContent).toContain("卓玛来信相告");
    expect(host.textContent).toContain("到了雅江·伏龙观");
    const regards = host.querySelector(".itin-detail-btn");
    expect(regards.textContent).toContain("托人捎礼");
    act(() => regards.click());
    expect(sent).toEqual(["shou_1"]);
    act(() => root.unmount());
    // 人在雅江但不在伏龙观：就在此地，写明会场在哪，不给进门按钮
    root = createRoot(host);
    act(() => root.render(<ItineraryList view={ceremonies("雅江", "江门街")} />));
    expect(host.textContent).toContain("就在此地");
    act(() => host.querySelector(".itin-row").click());
    expect(host.textContent).toContain("走到那间房门前");
    expect(host.querySelector(".itin-detail-btn")).toBeNull();
    act(() => root.unmount());
    // 站在伏龙观门前：点了只停在门口选身份
    root = createRoot(host);
    act(() => root.render(<ItineraryList view={ceremonies("雅江", "伏龙观")} />));
    act(() => host.querySelector(".itin-row").click());
    act(() => host.querySelector(".itin-detail-btn").click());
    expect(sessionUiStore.getState().ceremonyOpenId).toBe("shou_1");
    expect(sessionUiStore.getState().ceremonyEntrance).toBeNull();
  });

  it("邀约会面标种类与地点", () => {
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
