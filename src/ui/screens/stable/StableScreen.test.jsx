// @vitest-environment jsdom
// PAOMA-2 马厩面板：六动作渲染与调用参数（handlePaomaStable）、地点/人物/银两阻断、六维与记仇展示、空马厩；
// 手机端打开切中栏；样式红线。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StableBody } from "./StableScreen.jsx";
import { paomaStableView } from "../../../store/paomaStableView.js";
import { closeStable, openStable, sessionUiStore } from "../../../store/sessionUiStore.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("../../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});

const T = 24 * 20 + 10;
const horse = (id, extra = {}) => ({ id, label: `马${id}`, source: "马帮", origin: {}, 速度: 60, 耐力: 55, 胆气: 40, 性子: "烈", 伤病: 1, 心情: 50, grudges: {}, ...extra });
const view = (patch = {}) => paomaStableView({
  time: T, room: { name: "溪边小屋", npcs: [] }, char: { money: 300, special: {} }, inv: [], flags: [], questProgress: {},
  varTree: { 世界: { 马厩: { horses: [], active: null } } }, ...patch,
});

let host, root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });
const click = (el) => act(() => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
const btn = (text) => [...host.querySelectorAll("button")].find((b) => b.textContent.includes(text));

describe("马厩面板", () => {
  it("空马厩：提示三条入手路；来源按钮按地点人物置灰并写原因", () => {
    act(() => root.render(<StableBody view={view()} onStable={vi.fn()} />));
    expect(host.textContent).toContain("马厩还空着");
    expect(host.textContent).toContain("出赛马 未备");
    expect(btn("相马买马").disabled).toBe(true);
    expect(host.textContent).toContain("得找锅庄大掌柜兰措才买得到马帮的马。");
    expect(btn("套野马").disabled).toBe(true);
    expect(btn("借马").disabled).toBe(true);
  });

  it("兰措 / 野地 / 扎巴到位时，买、套、借三动作按 kind 调 handlePaomaStable", () => {
    const onStable = vi.fn();
    act(() => root.render(<StableBody view={view({ room: { name: "锅庄", npcs: [{ name: "锅庄大掌柜兰措" }] } })} onStable={onStable} />));
    click(btn("相马买马"));
    expect(onStable).toHaveBeenLastCalledWith("buy");
    act(() => root.render(<StableBody view={view({ room: { name: "草甸深处", npcs: [] } })} onStable={onStable} />));
    click(btn("套野马"));
    expect(onStable).toHaveBeenLastCalledWith("tame");
    act(() => root.render(<StableBody view={view({ room: { name: "演武场", npcs: [{ name: "康巴总教头·扎巴" }] } })} onStable={onStable} />));
    click(btn("借马"));
    expect(onStable).toHaveBeenLastCalledWith("borrow");
  });

  it("银两不够：买马置灰写实价", () => {
    act(() => root.render(<StableBody view={view({ room: { name: "锅庄", npcs: [{ name: "锅庄大掌柜兰措" }] }, char: { money: 5, special: {} } })} onStable={vi.fn()} />));
    expect(btn("相马买马").disabled).toBe(true);
    expect(host.textContent).toMatch(/银两不够（这匹.+要 \d+ 两）。/);
  });

  it("坐骑卡：六维与记仇惊马；选料喂马、歇蹄、换出赛马按 horseId 调用", () => {
    const onStable = vi.fn();
    const v = view({
      inv: [{ name: "黑豆健蹄料" }, { name: "雪山野蜂蜜" }],
      varTree: { 世界: { 马厩: { horses: [horse("a", { grudges: { 白玛次仁: 2 } }), horse("b", { 性子: "稳" })], active: "a" } } },
    });
    act(() => root.render(<StableBody view={v} onStable={onStable} />));
    expect(host.querySelectorAll(".st-horse")).toHaveLength(2);
    expect(host.textContent).toContain("记仇 白玛次仁 2/3：再同场惊马 62%（惊了总分 -10）");
    const cardB = host.querySelectorAll(".st-horse")[1];
    act(() => {
      const sel = cardB.querySelector("select");
      sel.value = "雪山野蜂蜜";
      sel.dispatchEvent(new Event("change", { bubbles: true }));
    });
    click([...cardB.querySelectorAll("button")].find((b) => b.textContent === "喂料"));
    expect(onStable).toHaveBeenLastCalledWith("feed", { horseId: "b", itemName: "雪山野蜂蜜" });
    click([...cardB.querySelectorAll("button")].find((b) => b.textContent.startsWith("歇蹄")));
    expect(onStable).toHaveBeenLastCalledWith("rest", { horseId: "b" });
    click([...cardB.querySelectorAll("button")].find((b) => b.textContent === "换作出赛马"));
    expect(onStable).toHaveBeenLastCalledWith("setActive", { horseId: "b" });
    expect([...host.querySelectorAll(".st-horse")][0].textContent).not.toContain("换作出赛马");
  });

  it("选中的饲料吃完后，喂料按有效回退提交剩下的料，不再提交已耗尽项（#923 Review）", () => {
    const onStable = vi.fn();
    const stable = { 世界: { 马厩: { horses: [horse("b", { 性子: "稳" })], active: "b" } } };
    const before = view({ inv: [{ name: "黑豆健蹄料" }, { name: "雪山野蜂蜜" }], varTree: stable });
    act(() => root.render(<StableBody view={before} onStable={onStable} />));
    const card = () => host.querySelector(".st-horse");
    act(() => {
      const sel = card().querySelector("select");
      sel.value = "雪山野蜂蜜";
      sel.dispatchEvent(new Event("change", { bubbles: true }));
    });
    // 蜂蜜吃完：背包里只剩黑豆料，卡片仍是同一个组件实例（选中态还记着蜂蜜）
    const after = view({ inv: [{ name: "黑豆健蹄料" }], varTree: stable });
    act(() => root.render(<StableBody view={after} onStable={onStable} />));
    expect(card().querySelector("select").value).toBe("黑豆健蹄料");
    click([...card().querySelectorAll("button")].find((b) => b.textContent === "喂料"));
    expect(onStable).toHaveBeenLastCalledWith("feed", { horseId: "b", itemName: "黑豆健蹄料" });
  });

  it("手机端：马厩弹窗压过建筑全屏容器（跑马节）；关掉马厩只撤这一层、不动其他界面状态", () => {
    const css = readFileSync("src/ui/screens/stable/stable.css", "utf8");
    const tokens = readFileSync("src/ui/tokens.css", "utf8");
    const mobile = readFileSync("src/ui/mobile.css", "utf8");
    const zTop = Number(tokens.match(/--z-top:\s*(\d+)/)[1]);
    const buildingZ = Number(mobile.match(/\.mobile-building-root(?::where\(:not\(\[data-cohab="dungeon"\]\)\))?\s*\{[^}]*?z-index:\s*(\d+)/)[1]);
    const rule = css.match(/@media \(max-width: 767px\)\s*\{[^}]*\.ui-modal-root\.stable-modal-root\s*\{[^}]*z-index:\s*calc\(var\(--z-top\) \+ (\d+)\)/);
    expect(rule).toBeTruthy();
    expect(zTop + Number(rule[1])).toBeGreaterThan(buildingZ);
    expect(readFileSync("src/ui/screens/stable/StableScreen.jsx", "utf8")).toContain('className="stable-modal-root"');
    sessionUiStore.setState({ stableOpen: true, centerView: "festival-keep" });
    closeStable();
    expect(sessionUiStore.getState()).toMatchObject({ stableOpen: false, centerView: "festival-keep" });
  });

  it("不在马厩：喂料、歇蹄、换马都置灰并写明得回马厩", () => {
    const v = view({ room: { name: "打箭炉", npcs: [] }, inv: [{ name: "黑豆健蹄料" }], varTree: { 世界: { 马厩: { horses: [horse("a"), horse("b")], active: "a" } } } });
    act(() => root.render(<StableBody view={v} onStable={vi.fn()} />));
    const cardB = host.querySelectorAll(".st-horse")[1];
    expect([...cardB.querySelectorAll("button")].every((b) => b.disabled)).toBe(true);
    expect(cardB.textContent).toContain("得牵回马厩才好喂料。");
    expect(cardB.textContent).toContain("得回马厩才好换出赛马。");
  });

  it("手机端打开马厩切回中栏", () => {
    sessionUiStore.setState({ isMobile: true, mobileColumn: "right", stableOpen: false });
    openStable();
    expect(sessionUiStore.getState()).toMatchObject({ stableOpen: true, mobileColumn: "center" });
    sessionUiStore.setState({ isMobile: false, stableOpen: false });
  });
});

describe("马厩样式红线", () => {
  const files = ["StableScreen.jsx", "StableParts.jsx", "stable.css"].map((f) => readFileSync(`src/ui/screens/stable/${f}`, "utf8"));
  it("零内联 style、零 emoji、零渐变阴影、圆角只 0/2px、无裸色值", () => {
    for (const text of files) {
      expect(text).not.toMatch(/style=\{\{/);
      expect(text).not.toMatch(/\p{Extended_Pictographic}/u);
      expect(text).not.toMatch(/gradient|box-shadow|text-shadow|drop-shadow/);
      for (const m of text.matchAll(/border-radius:\s*([^;]+);/g)) expect(["0", "2px"]).toContain(m[1].trim());
      expect(text).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    }
  });
});
