// @vitest-environment jsdom
// 选址菜单（约见与留守共用）：每处标离你几个时辰；约见可定几日后见、等几日；留守挑一处即刻落位、可唤回。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import StationPicker from "./StationPicker.jsx";
import RendezvousPicker from "./RendezvousPicker.jsx";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host; let root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

const places = [
  { district: "鱼定村", anchor: "村口", ticks: 1, distance: "半个时辰", here: true, rooms: [
    { name: "村口", desc: "界石", ticks: 0, distance: "就在此处" },
    { name: "老孙饭馆", desc: "木桌", ticks: 1, distance: "半个时辰" },
  ] },
  { district: "锦官城", anchor: "北门", ticks: 3, distance: "一个半时辰", rooms: [
    { name: "北门", desc: "城门", ticks: 3, distance: "一个半时辰" },
  ] },
];
const q = (sel) => document.querySelector(sel);
const byText = (sel, text) => [...document.querySelectorAll(sel)].find((el) => el.textContent.includes(text));

describe("选址菜单", () => {
  it("据点页签与房间卡都标离你多远；全图据点都在", () => {
    act(() => root.render(<StationPicker name="雪豹" places={places} onPick={vi.fn()} onClose={vi.fn()} />));
    // 人在本据点深处（离门户半个时辰）也写「你在这里」
    expect(byText(".rdv-district", "鱼定村").textContent).toContain("你在这里");
    expect(byText(".rdv-district", "锦官城").textContent).toContain("离你一个半时辰");
    expect(byText(".rdv-room", "村口").querySelector(".rdv-room-dist").textContent).toBe("你就在这里");
    expect(byText(".rdv-room", "老孙饭馆").querySelector(".rdv-room-dist").textContent).toBe("离你半个时辰");
    act(() => byText(".rdv-district", "锦官城").click());
    expect(byText(".rdv-room", "北门").querySelector(".rdv-room-dist").textContent).toBe("离你一个半时辰");
  });

  it("留守：挑一处后「就守在这里」交出落点；在留守的可唤回", () => {
    const onPick = vi.fn(); const onRecall = vi.fn();
    act(() => root.render(<StationPicker name="雪豹" places={places} stationedAt={{ district: "锦官城", roomId: "北门", roomName: "北门" }}
      onPick={onPick} onRecall={onRecall} onClose={vi.fn()} />));
    expect(q(".rdv-sub").textContent).toContain("眼下留守在锦官城·北门");
    // 打开时停在留守所在的据点
    expect(byText(".rdv-district", "锦官城").getAttribute("aria-selected")).toBe("true");
    const confirm = byText(".rdv-actions button", "就守在这里");
    expect(confirm.disabled).toBe(true);
    act(() => byText(".rdv-district", "鱼定村").click());
    act(() => byText(".rdv-room", "老孙饭馆").click());
    expect(q(".rdv-summary").textContent).toContain("守在鱼定村·老孙饭馆");
    act(() => confirm.click());
    expect(onPick).toHaveBeenCalledWith({ district: "鱼定村", roomId: "老孙饭馆", roomName: "老孙饭馆" });
    act(() => byText(".rdv-actions button", "唤回随行").click());
    expect(onRecall).toHaveBeenCalled();
  });

  it("约见：可定几日后见、等几日，交给发信的落点里带着日子", () => {
    const onPick = vi.fn();
    act(() => root.render(<RendezvousPicker name="苏唐" places={places} now={0} pigeons={1} onPick={onPick} onClose={vi.fn()} />));
    expect(q(".rdv-sub").textContent).toContain("苏唐一日后到你选的地方，在那里等你一日");
    act(() => byText("[aria-label='几日后见'] .rdv-day", "三日后").click());
    act(() => byText("[aria-label='等你几日'] .rdv-day", "两日").click());
    expect(q(".rdv-sub").textContent).toContain("苏唐三日后到你选的地方，在那里等你两日");
    act(() => byText(".rdv-room", "老孙饭馆").click());
    expect(q(".rdv-summary").textContent).toContain("第4日");
    expect(q(".rdv-summary").textContent).toContain("离你半个时辰");
    act(() => byText(".rdv-actions button", "放飞信鸽约见").click());
    expect(onPick).toHaveBeenCalledWith({ district: "鱼定村", inner: "老孙饭馆", note: "", days: 3, stay: 2 });
  });
});
