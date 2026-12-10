// @vitest-environment jsdom
// COOK-7/8 灶事簿界面：三页渲染与点击走处理器；新鲜度色标；手机端切中栏；样式红线。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { KitchenAffairsBody } from "./KitchenAffairsScreen.jsx";
import { openKitchenAffairs, sessionUiStore } from "../../../store/sessionUiStore.js";
import { dayOfTime } from "../../../domain/rules/economy/pouch.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("../../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});

const T = 24 * 5 + 10;
const DAY = dayOfTime(T);
const STATE = {
  time: T, room: { name: "鱼定村" }, innerRoomName: "灶房", char: { special: {}, money: 50, hp: [90, 100] },
  inv: [{ name: "鱼定村青稞" }, { name: "甜酒曲" }, { name: "牦牛腱子肉", bornDay: DAY - 30 }, { name: "熊猫笋", bornDay: DAY }],
  varTree: { 世界: { 酒窖: { tanks: [{ id: "b", recipeId: "brew_qk_tian", downDay: DAY - 2, dueDay: DAY, state: "mature" }] } } },
  companionState: {}, flags: [], questProgress: {},
};

let host, root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });
const click = (el) => act(() => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
const btn = (text) => [...host.querySelectorAll("button")].find((b) => b.textContent.includes(text));

describe("灶事簿", () => {
  it("溪边酒窖：选基底与曲出预演，封坛下窖与开坛取酒走 handleCellar", () => {
    const h = { handleCellar: vi.fn() };
    act(() => root.render(<KitchenAffairsBody tab="cellar" state={STATE} handlers={h} />));
    expect(host.querySelectorAll(".ka-recipe")).toHaveLength(20);
    expect(host.textContent).toContain("溪边青稞米酒");
    click(btn("封坛下窖"));
    expect(h.handleCellar).toHaveBeenCalledWith("down", { recipeId: "brew_qk_tian" });
    click(btn("开坛取酒"));
    expect(h.handleCellar).toHaveBeenCalledWith("up", { tankId: "b" });
    click(btn("麦曲"));
    expect(host.textContent).toContain("缺曲「麦曲」");
    expect(host.textContent).toContain("无人看坛：逾期 1 日降一档，3 日酸败");
  });

  it("食材袋：发馊标红在前，单件沤肥/炼黑暗料理与一键沤肥走对应处理器；旧余味定星区块已撤除", () => {
    const h = { handleCompost: vi.fn(), handleDarkCook: vi.fn() };
    act(() => root.render(<KitchenAffairsBody tab="pouch" state={STATE} handlers={h} />));
    const first = host.querySelector(".ka-item");
    expect(first.dataset.tone).toBe("spoiled");
    expect(first.textContent).toContain("发馊");
    expect(host.querySelector('.ka-item[data-tone="fresh"]').textContent).toContain("熊猫笋");
    click([...first.querySelectorAll("button")].find((b) => b.textContent === "沤肥"));
    expect(h.handleCompost).toHaveBeenCalledWith(expect.objectContaining({ index: 2, sig: expect.any(String) }));
    click([...first.querySelectorAll("button")].find((b) => b.textContent === "炼黑暗料理"));
    expect(h.handleDarkCook).toHaveBeenCalledWith(expect.objectContaining({ index: 2, sig: expect.any(String) }));
    click(btn("一键沤肥"));
    expect(h.handleCompost).toHaveBeenLastCalledWith(null);
    expect(host.textContent).not.toContain("余味大阵仗");
    expect(host.querySelector('[aria-label="余味大阵仗定星"]')).toBeNull();
  });

  it("请厨差事：差事板与围炉判门原因；接单与围炉走 handleFoodNetwork", () => {
    const h = { handleFoodNetwork: vi.fn() };
    act(() => root.render(<KitchenAffairsBody tab="errand" state={STATE} handlers={h} />));
    expect(host.textContent).toContain("得当面在桑杰朵杰跟前接这单。");
    expect(btn("围炉").disabled).toBe(true);
    const week = Math.floor(DAY / 7);
    const withErrand = { ...STATE, varTree: { 世界: { 请厨差事: { active: { id: `tusi_w${week}`, key: "tusi", mark: 0, week } } } } };
    act(() => root.render(<KitchenAffairsBody tab="errand" state={withErrand} handlers={h} />));
    expect(host.querySelector('.ka-step[data-phase="current"]').textContent).toBe("筹备三道");
    expect(host.textContent).toContain("亲手做的菜：0 / 3");
  });

  it("手机端打开灶事簿切回中栏", () => {
    sessionUiStore.setState({ isMobile: true, mobileColumn: "left", kitchenAffairsTab: null });
    openKitchenAffairs("pouch");
    expect(sessionUiStore.getState()).toMatchObject({ kitchenAffairsTab: "pouch", mobileColumn: "center" });
    sessionUiStore.setState({ isMobile: false, kitchenAffairsTab: null });
  });
});

describe("灶事簿样式红线", () => {
  const files = ["KitchenAffairsScreen.jsx", "CellarPouchTabs.jsx", "ErrandTab.jsx", "kitchenAffairs.css"].map((f) => readFileSync(`src/ui/screens/kitchenAffairs/${f}`, "utf8"));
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
