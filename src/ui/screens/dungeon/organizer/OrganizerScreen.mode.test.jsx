// @vitest-environment jsdom
// 切片 2 Review 修：点当前已激活的类别页签不得清空选中场次、不得重挂丢未保存编辑。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OrganizerScreen } from "./OrganizerScreen.jsx";
import { gameStore } from "../../../../store/gameStore.js";
import { openOrganizer, sessionUiStore } from "../../../../store/sessionUiStore.js";
import { buildWeddingConfig } from "../../../../plugins/dungeon/rules/weddingFeast.js";
import { startCeremony } from "../../../../plugins/dungeon/rules/ceremony.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("../../../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});

const wedding = (id, district) => {
  const cfg = buildWeddingConfig({ id, district });
  return { ...startCeremony(cfg, `${id}|seed`, { startHour: 80 }), cast: { couple: ["甲", "乙"], guests: ["老孙"], district } };
};

let host, root;
beforeEach(() => {
  host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host);
  gameStore.setState({
    time: 80, room: { name: "鱼定村" }, char: { money: 300, special: {} }, paomaFestival: null,
    varTree: { 世界: { 盛事: { wedding_a: wedding("wedding_a", "雅江"), wedding_b: wedding("wedding_b", "鱼定村") } } },
  });
  sessionUiStore.setState({ isMobile: false, organizerOpen: null });
});
afterEach(() => { act(() => root.unmount()); host.remove(); sessionUiStore.setState({ organizerOpen: null }); });
const click = (el) => act(() => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
const btn = (text) => [...document.querySelectorAll("button")].find((b) => b.textContent.includes(text));

describe("类别页签守卫", () => {
  it("选中非首场盛事并改了规格后，再点已激活的「红白喜事总管」：场次与未保存编辑都保留", () => {
    act(() => { openOrganizer("feast", "wedding_b"); });
    act(() => root.render(<OrganizerScreen handlers={{}} />));
    expect(btn("鱼定村成亲").dataset.on).toBe("true");
    click(btn("大宴"));
    expect(btn("大宴").getAttribute("aria-pressed")).toBe("true");
    click(btn("红白喜事总管"));
    expect(sessionUiStore.getState().organizerOpen).toEqual({ mode: "feast", id: "wedding_b" });
    expect(btn("鱼定村成亲").dataset.on).toBe("true");
    expect(btn("大宴").getAttribute("aria-pressed")).toBe("true");
  });
  it("切到另一类别仍照常切换", () => {
    act(() => { openOrganizer("feast", "wedding_b"); });
    act(() => root.render(<OrganizerScreen handlers={{}} />));
    click(btn("跑马会首"));
    expect(sessionUiStore.getState().organizerOpen).toEqual({ mode: "paoma", id: null });
  });
});
