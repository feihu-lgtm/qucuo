// @vitest-environment jsdom
// 「女眷一次卡」抉择条：弹问三选、亮卡待用开关、亲密篇幅四档写进 apiCfg。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gameStore } from "../../store/gameStore.js";
import { sessionUiStore } from "../../store/sessionUiStore.js";

vi.mock("../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});
const { default: IntimateTicketBar } = await import("./IntimateTicketBar.jsx");

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const TICKET = { name: "女眷一次卡·不可拒绝" };
let host; let root;
beforeEach(() => {
  host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host);
  act(() => sessionUiStore.setState({ nsfwOn: true, ticketPrompt: null, ticketArmed: false, apiCfg: { ...sessionUiStore.getState().apiCfg, intentBudgets: {} } }));
});
afterEach(() => { act(() => root.unmount()); host.remove(); });

describe("女眷一次卡抉择条", () => {
  it("弹问：亮卡发出补上亮卡的话；不用卡照常发原话；再想想只收起", () => {
    const sent = [];
    act(() => gameStore.setState({ inv: [TICKET], varTree: {} }));
    act(() => sessionUiStore.setState({ ticketPrompt: { npc: "苏唐", affection: 10, threshold: 60, text: "抱住苏唐", opts: {} } }));
    act(() => root.render(<IntimateTicketBar act={(t) => sent.push(t)} />));
    const btn = (label) => [...host.querySelectorAll("button")].find((b) => b.textContent.includes(label));
    expect(host.textContent).toContain("还没到亲密的时候");
    act(() => btn("亮卡发出").click());
    expect(sent[0]).toBe("抱住苏唐（亮出「女眷一次卡·不可拒绝」）");
    act(() => sessionUiStore.setState({ ticketPrompt: { npc: "苏唐", affection: 10, threshold: 60, text: "抱住苏唐", opts: {} } }));
    act(() => btn("不用卡").click());
    expect(sent[1]).toBe("抱住苏唐");
    act(() => sessionUiStore.setState({ ticketPrompt: { npc: "苏唐", affection: 10, threshold: 60, text: "抱住苏唐", opts: {} } }));
    act(() => btn("再想想").click());
    expect(sent).toHaveLength(2);
    expect(sessionUiStore.getState().ticketPrompt).toBeNull();
  });

  it("身上有卡：亮卡待用开关；私密现场里篇幅四档写进 apiCfg.intentBudgets.INTIMATE", () => {
    act(() => gameStore.setState({ inv: [TICKET], varTree: { 世界: { 私密现场: { npc: "元朵朵", place: "鱼定村" } } } }));
    act(() => root.render(<IntimateTicketBar act={() => {}} />));
    const arm = host.querySelector(".itk-arm");
    act(() => arm.click());
    expect(sessionUiStore.getState().ticketArmed).toBe(true);
    const long = [...host.querySelectorAll(".itk-chip")].find((b) => b.textContent.startsWith("长"));
    act(() => long.click());
    expect(sessionUiStore.getState().apiCfg.intentBudgets.INTIMATE).toBe(1000);
  });

  it("没卡、不在私密现场、关了风月：不占位", () => {
    act(() => gameStore.setState({ inv: [], varTree: {} }));
    act(() => root.render(<IntimateTicketBar act={() => {}} />));
    expect(host.innerHTML).toBe("");
  });

  it("样式只取令牌、零内联 style", () => {
    const jsx = readFileSync("src/ui/components/IntimateTicketBar.jsx", "utf8");
    const css = readFileSync("src/ui/components/intimateTicketBar.css", "utf8");
    expect(jsx).not.toMatch(/style=\{\{/);
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,6}\b/);
  });
});
