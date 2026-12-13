// @vitest-environment jsdom
// 换据点后建筑面板自动收起：先进消失动画态，动画时长到点才真正关；同一拍在新据点开的门不误关。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TRAVEL_CLOSE_MS, useCloseBuildingOnTravel } from "./useCloseBuildingOnTravel.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;
let closing;
function Probe(props) {
  closing = useCloseBuildingOnTravel(props);
  return null;
}
const render = (props) => act(() => { root.render(<Probe {...props} />); });

beforeEach(() => {
  vi.useFakeTimers();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

describe("useCloseBuildingOnTravel", () => {
  it("换了据点：先播消失动画，到点才关", () => {
    const onClose = vi.fn();
    render({ panelKey: "shop:晒谷演武场", roomName: "鱼定村", onClose });
    expect(closing).toBe(false);
    render({ panelKey: "shop:晒谷演武场", roomName: "锦官城", onClose });
    expect(closing).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(TRAVEL_CLOSE_MS); });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(closing).toBe(false);
  });

  it("移动和开门同一拍：面板是在新据点开的，不关", () => {
    const onClose = vi.fn();
    render({ panelKey: null, roomName: "鱼定村", onClose });
    render({ panelKey: "teahouse:老孙饭馆", roomName: "锦官城", onClose });
    act(() => { vi.advanceTimersByTime(TRAVEL_CLOSE_MS * 2); });
    expect(closing).toBe(false);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("地宫共屏豁免；据点没变不关", () => {
    const onClose = vi.fn();
    render({ panelKey: "dungeon:地宫", roomName: "鱼定村", exempt: true, onClose });
    render({ panelKey: "dungeon:地宫", roomName: "熊山口", exempt: true, onClose });
    render({ panelKey: "shop:a", roomName: "熊山口", onClose });
    render({ panelKey: "shop:a", roomName: "熊山口", onClose });
    act(() => { vi.advanceTimersByTime(TRAVEL_CLOSE_MS * 2); });
    expect(onClose).not.toHaveBeenCalled();
  });
});
