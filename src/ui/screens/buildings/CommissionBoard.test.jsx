// @vitest-environment jsdom
// 告示栏「民间委托」：说书人写成之前与写不出时只显示事实行；写成后标题、事由、箱底报酬名换成现写的；
// 接下时把现写文字一并交给处理器；接着的单子办妥才出「交差」。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CommissionBoard from "./CommissionBoard.jsx";
import { gameStore } from "../../../store/gameStore.js";
import { commissionTextStore, putCommissionTexts } from "../../../store/commissionTextStore.js";
import { commissionBoard } from "../../../domain/rules/quests/radiantCommission.js";

vi.mock("../../../copy/loadCopy.js", () => ({ loadCopy: () => "（文案桩）" }));
vi.mock("../../../app/calls/commissionText.js", () => ({ writeCommissionTexts: vi.fn(() => Promise.resolve({ skip: true })) }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host, root;
beforeEach(() => {
  commissionTextStore.setState({ texts: {}, boards: {} });
  act(() => gameStore.setState({ time: 0, varTree: {}, questProgress: {}, flags: [], inv: [], char: { special: { 气运: 5, 智谋: 5 } } }));
  host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); });

describe("CommissionBoard", () => {
  it("没写成时：标题是事实标题、没有事由、箱底报酬是事实占位名；变体卡带金线标记", () => {
    act(() => root.render(<CommissionBoard district="打箭炉" onAccept={() => {}} onClaim={() => {}} />));
    const board = commissionBoard({ district: "打箭炉", time: 0 });
    const quirk = board.find((c) => c.quirk);
    const card = host.querySelector(".commission-card[data-quirk]");
    expect(card.querySelector(".commission-reason")).toBeNull();
    expect(card.querySelector(".commission-item").textContent).toBe(quirk.reward.item.name);
    expect(card.querySelector(".commission-heirloom").textContent).toBe("箱底");
    expect(card.querySelector(".commission-title").textContent).toMatch(/教训|切磋赢|捎一件/);
  });

  it("写成后换上现写的标题、事由与箱底报酬名；接下时文字一并交出", () => {
    const onAccept = vi.fn();
    const quirk = commissionBoard({ district: "打箭炉", time: 0 }).find((c) => c.quirk);
    act(() => root.render(<CommissionBoard district="打箭炉" onAccept={onAccept} onClaim={() => {}} />));
    act(() => putCommissionTexts([{ id: quirk.id, title: "看清那一剑", reason: "他输了好多回。", rewardName: "刻满正字的木剑", rewardDesc: "每摔一回刻一笔。" }]));
    const card = host.querySelector(".commission-card[data-quirk]");
    expect(card.querySelector(".commission-title").textContent).toContain("看清那一剑");
    expect(card.querySelector(".commission-reason").textContent).toBe("他输了好多回。");
    expect(card.querySelector(".commission-item").textContent).toBe("刻满正字的木剑");
    act(() => card.querySelector("button").click());
    expect(onAccept).toHaveBeenCalledWith(expect.objectContaining({ id: quirk.id, text: expect.objectContaining({ title: "看清那一剑" }) }));
  });

  it("接着的单子办妥了出「交差」，没办妥写还差什么", () => {
    const c = commissionBoard({ district: "打箭炉", time: 0 }).find((x) => x.kind === "fetch");
    const onClaim = vi.fn();
    act(() => gameStore.setState({ questProgress: { [c.id]: { active: true, count: 0, snapshot: { ...c, title: "某单", radiant: true } } } }));
    act(() => root.render(<CommissionBoard district="打箭炉" onAccept={() => {}} onClaim={onClaim} />));
    expect(host.querySelector('.commission-card[data-state="active"] .commission-wait').textContent).toBe("东西还没到手");
    act(() => gameStore.setState({ inv: [{ name: c.item.name, equipped: false }] }));
    act(() => host.querySelector('.commission-card[data-state="ready"] button').click());
    expect(onClaim).toHaveBeenCalledWith(expect.objectContaining({ id: c.id }));
  });
});
