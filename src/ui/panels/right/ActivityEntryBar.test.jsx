// @vitest-environment jsdom
// 右栏顶「此地可入」入口条：零活动零占位；单个活动金字加描金「进入」；多个并排成签条；
// 没点开过的打一粒朱砂（同来信未读），点开即消，从别处进去的也算看过。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import ActivityEntryBar from "./ActivityEntryBar.jsx";
import { gameStore } from "../../../store/gameStore.js";
import { sessionUiStore, setActiveBuilding } from "../../../store/sessionUiStore.js";
import { ACTIVITY_SEEN_KEY, activitySeenStore } from "../../../store/activitySeenStore.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host, root;
const place = (name, innerRoomName, varTree = {}) => act(() => gameStore.setState({ room: { name }, innerRoomName, varTree, questProgress: {} }));
const mount = () => act(() => root.render(<ActivityEntryBar />));
const bar = () => host.querySelector(".activity-entry");
const dots = () => host.querySelectorAll(".activity-dot").length;

beforeEach(() => {
  window.localStorage.clear();
  activitySeenStore.setState({ keys: [] });
  sessionUiStore.setState({ activeBuilding: null, ceremonyOpenId: null });
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); });

describe("ActivityEntryBar", () => {
  it("据点没有副本也没有盛事：不渲染，零占位", () => {
    place("无此地", "");
    mount();
    expect(host.innerHTML).toBe("");
  });

  it("单个活动：金字去处 + 描金「进入」+ 新开红点；点进入打开地宫建筑，红点消并记住", () => {
    place("白塔", "白塔地宫");
    mount();
    expect(bar().getAttribute("aria-label")).toBe("此地可入");
    expect(host.querySelector(".activity-entry-name").textContent).toBe("白塔地宫新开");
    expect(host.querySelector(".activity-entry-sub").textContent).toBe("封闭探险");
    expect(dots()).toBe(1);
    act(() => host.querySelector(".activity-entry-go").click());
    expect(sessionUiStore.getState().activeBuilding).toMatchObject({ id: "baita_crypt_entrance", district: "白塔" });
    expect(dots()).toBe(0);
    expect(host.querySelector(".activity-entry-state").textContent).toBe("此刻在内");
    expect(JSON.parse(window.localStorage.getItem(ACTIVITY_SEEN_KEY))).toContain("dungeon:white_pagoda_crypt");
  });

  it("建筑不在眼前：不给假按钮，写明在哪间房门前可入，红点照亮", () => {
    place("白塔", "塔基石柱前院");
    mount();
    expect(host.querySelector(".activity-entry-go")).toBeNull();
    expect(host.querySelector(".activity-entry-state").textContent).toBe("在「白塔地宫」门前可入");
    expect(dots()).toBe(1);
  });

  it("多个活动并排成签条：可进的是按钮，不在眼前的是虚线签；看过的不再亮", () => {
    activitySeenStore.setState({ keys: ["dungeon:jingguan_shuwang_crypt"] });
    place("锦官城", "锦官鬼市入口");
    mount();
    expect(bar().getAttribute("aria-label")).toBe("锦官城此刻可入");
    const tags = [...host.querySelectorAll(".activity-entry-tag")];
    expect(tags.map((t) => t.tagName)).toEqual(["BUTTON", "SPAN"]);
    expect(tags[1].dataset.state).toBe("away");
    expect(tags[1].textContent).toBe("蜀王府地宫在「王府枯井」");
    expect(tags[0].querySelector(".activity-dot")).not.toBeNull();
    expect(tags[1].querySelector(".activity-dot")).toBeNull();
  });

  it("盛事与大集并存：人在大集时盛事只写在哪，走到会场门前点签条才停在门口选身份；从左栏建筑进大集也算看过", () => {
    const varTree = { 世界: { 盛事: { wedding_1: { kind: "ceremony", status: "running", cast: { couple: ["阿甲", "阿乙"], district: "鱼定村" } } } } };
    place("鱼定村", "大集彩旗牌坊", varTree);
    mount();
    expect(dots()).toBe(2);
    // 会场在村口：人在大集，喜宴是虚线签，写明在哪，不给假按钮
    const away = [...host.querySelectorAll("span.activity-entry-tag")].find((n) => n.textContent.includes("阿甲、阿乙的喜宴"));
    expect(away?.textContent).toContain("村口");
    act(() => setActiveBuilding({ id: "yuding_market_fair", name: "村口大集", district: "鱼定村" }));
    expect(dots()).toBe(1);
    act(() => setActiveBuilding(null));
    // 走到村口：喜宴签条可点，点下只停在门口（入口未定），不默认塞进宾客席
    place("鱼定村", "村口", varTree);
    const [wedding] = [...host.querySelectorAll("button.activity-entry-tag, button.activity-entry-go")]
      .filter((n) => n.closest(".activity-entry")?.textContent.includes("阿甲、阿乙的喜宴"));
    act(() => wedding.click());
    expect(sessionUiStore.getState().ceremonyOpenId).toBe("wedding_1");
    expect(sessionUiStore.getState().ceremonyEntrance).toBeNull();
    act(() => sessionUiStore.setState({ ceremonyOpenId: null }));
    expect(dots()).toBe(0);
  });
});
