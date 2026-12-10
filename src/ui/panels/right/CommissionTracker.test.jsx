// @vitest-environment jsdom
// 右栏「手头委托」：接下的民间委托在任务面看得见；办妥了提示可到任一告示栏交差（每块告示栏都收）；没接就不占位置。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CommissionTracker from "./CommissionTracker.jsx";
import { gameStore } from "../../../store/gameStore.js";

vi.mock("../../../copy/loadCopy.js", () => ({ loadCopy: () => "（文案桩）" }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host, root;
const fetchSnap = { radiant: true, kind: "fetch", giver: "才旦", title: "替才旦较真", boardDistrict: "鱼定土司", item: { name: "雅州边茶砖", district: "丹霞城", shopName: "溪卡纳租庄仓" }, reward: { money: 20 } };
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

describe("CommissionTracker", () => {
  it("没接委托时不占位置", () => {
    act(() => gameStore.setState({ questProgress: {}, inv: [] }));
    act(() => root.render(<CommissionTracker />));
    expect(host.innerHTML).toBe("");
  });

  it("列出手头委托与还差什么；东西到手后改提示可到任一告示栏交差", () => {
    act(() => gameStore.setState({ questProgress: { rq_x: { active: true, count: 0, snapshot: fetchSnap }, done_y: { active: false } }, inv: [] }));
    act(() => root.render(<CommissionTracker />));
    expect(host.querySelectorAll(".commission-card")).toHaveLength(1);
    expect(host.querySelector(".commission-giver").textContent).toBe("才旦");
    expect(host.querySelector(".commission-fact").textContent).toContain("溪卡纳租庄仓");
    expect(host.querySelector(".commission-wait").textContent).toBe("东西还没到手");
    act(() => gameStore.setState({ inv: [{ name: "雅州边茶砖", quality: "白", equipped: false }] }));
    expect(host.querySelector(".commission-card").dataset.state).toBe("ready");
    expect(host.querySelector(".commission-wait").textContent).toBe("办妥了，可到任一告示栏交差");
  });

  it("任务面给的新动静集合里有这件委托时，卡上挂一粒红点", () => {
    act(() => gameStore.setState({ questProgress: { rq_x: { active: true, count: 0, snapshot: fetchSnap } }, inv: [] }));
    act(() => root.render(<CommissionTracker freshIds={new Set(["rq_x"])} />));
    expect(host.querySelector(".commission-fresh")).not.toBeNull();
    act(() => root.render(<CommissionTracker freshIds={new Set()} />));
    expect(host.querySelector(".commission-fresh")).toBeNull();
  });
});

