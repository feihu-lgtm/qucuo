// @vitest-environment jsdom
// 留守选址菜单宿主：队伍面板记下要给谁挑后在全局浮层里弹出；挑好落位、唤回、取消都清掉这一笔。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import StationPickerHost from "./StationPickerHost.jsx";
import { sessionUiStore } from "../../store/sessionUiStore.js";
import { gameStore } from "../../store/gameStore.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host; let root;
beforeEach(() => {
  host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host);
  gameStore.setState({ room: { name: "鱼定村", npcs: [] }, innerRoomName: "村口", questProgress: {}, flags: [], inv: [], char: {}, varTree: {} });
});
afterEach(() => { act(() => root.unmount()); host.remove(); sessionUiStore.setState({ stationPickerFor: null }); });

const cs = (stationed = null) => ({ snowLeopard: { unlocked: true, active: false, data: { name: "雪豹" }, ...(stationed ? { stationed } : {}) } });
const byText = (sel, text) => [...host.querySelectorAll(sel)].find((el) => el.textContent.includes(text));

describe("StationPickerHost", () => {
  it("没记下要给谁挑时什么都不弹", () => {
    act(() => root.render(<StationPickerHost companionState={cs()} onStationCompanion={vi.fn()} />));
    expect(host.querySelector(".rdv-panel")).toBeNull();
  });

  it("记下后弹出全图选址菜单，挑好一处即落位并收起", () => {
    const onStation = vi.fn();
    sessionUiStore.setState({ stationPickerFor: { key: "snowLeopard", label: "雪豹" } });
    act(() => root.render(<StationPickerHost companionState={cs()} onStationCompanion={onStation} />));
    expect(host.querySelector(".rdv-title").textContent).toBe("让雪豹留守何处");
    expect(byText(".rdv-district", "鱼定村").textContent).toContain("你在这里");
    expect(host.querySelectorAll(".rdv-district").length).toBeGreaterThan(1);
    act(() => byText(".rdv-room", "老孙饭馆").click());
    act(() => byText(".rdv-actions button", "就守在这里").click());
    expect(onStation).toHaveBeenCalledWith("snowLeopard", { district: "鱼定村", roomId: "老孙饭馆", roomName: "老孙饭馆" });
    expect(sessionUiStore.getState().stationPickerFor).toBeNull();
  });

  it("已在留守的可唤回随行；取消不改动", () => {
    const onStation = vi.fn();
    const at = { district: "鱼定村", roomId: "歇马居", roomName: "歇马居" };
    sessionUiStore.setState({ stationPickerFor: { key: "snowLeopard", label: "雪豹" } });
    act(() => root.render(<StationPickerHost companionState={cs(at)} onStationCompanion={onStation} />));
    act(() => byText(".rdv-actions button", "唤回随行").click());
    expect(onStation).toHaveBeenCalledWith("snowLeopard", null);
    expect(sessionUiStore.getState().stationPickerFor).toBeNull();

    onStation.mockClear();
    sessionUiStore.setState({ stationPickerFor: { key: "snowLeopard", label: "雪豹" } });
    act(() => root.render(<StationPickerHost companionState={cs(at)} onStationCompanion={onStation} />));
    act(() => byText(".rdv-actions button", "取消").click());
    expect(onStation).not.toHaveBeenCalled();
    expect(sessionUiStore.getState().stationPickerFor).toBeNull();
  });
});
