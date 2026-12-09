// @vitest-environment jsdom
// 告示栏「民间委托」：卡片写明谁托的、找谁或去哪买、给什么，七维加成明写；点接下 / 交差回调到处理器。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CommissionBoard from "./CommissionBoard.jsx";
import { gameStore } from "../../../store/gameStore.js";
import { commissionBoard } from "../../../domain/rules/quests/radiantCommission.js";

vi.mock("../../../copy/loadCopy.js", () => ({ loadCopy: () => "（文案桩）" }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host, root;
beforeEach(() => {
  act(() => gameStore.setState({ time: 0, varTree: {}, questProgress: {}, flags: [], inv: [], char: { special: { 气运: 9, 智谋: 5 } } }));
  host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); });

describe("CommissionBoard", () => {
  it("列出此刻三张委托，委托人名、事实行与报酬都在；气运 9 的加成写在卡上；接下回调带整张单子", () => {
    const onAccept = vi.fn();
    act(() => root.render(<CommissionBoard district="打箭炉" onAccept={onAccept} onClaim={() => {}} />));
    const board = commissionBoard({ district: "打箭炉", time: 0 });
    const cards = host.querySelectorAll(".commission-card");
    expect(cards).toHaveLength(board.length);
    expect(cards[0].querySelector(".commission-giver").textContent).toBe(board[0].giver);
    expect(cards[0].querySelector(".commission-fact").textContent.length).toBeGreaterThan(4);
    if (board.some((c) => c.reward.item)) expect(host.textContent).toContain("气运 9：成色看涨");
    act(() => cards[0].querySelector("button").click());
    expect(onAccept).toHaveBeenCalledWith(expect.objectContaining({ id: board[0].id, giver: board[0].giver }));
  });

  it("接着的单子办妥了出「交差」，没办妥写还差什么", () => {
    const c = commissionBoard({ district: "打箭炉", time: 0 }).find((x) => x.kind === "fetch");
    const onClaim = vi.fn();
    act(() => gameStore.setState({ questProgress: { [c.id]: { active: true, count: 0, snapshot: { ...c, radiant: true } } } }));
    act(() => root.render(<CommissionBoard district="打箭炉" onAccept={() => {}} onClaim={onClaim} />));
    expect(host.querySelector('.commission-card[data-state="active"] .commission-wait').textContent).toBe("东西还没到手");
    act(() => gameStore.setState({ inv: [{ name: c.item.name, equipped: false }] }));
    const btn = host.querySelector('.commission-card[data-state="ready"] button');
    act(() => btn.click());
    expect(onClaim).toHaveBeenCalledWith(expect.objectContaining({ id: c.id }));
  });
});
