// WO-26N 茶馆对齐共用条：共用条已免费摆出的风声，花钱听的池里逐字剔除；
// 茶馆屏自身不画局势卡（共用条承担，不重复）。
import { describe, it, expect, afterEach } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import TeahouseScreen from "./TeahouseScreen.jsx";
import { gameStore } from "../../../store/gameStore.js";

const BUILDING = { id: "tea_x", type: "teahouse", name: "老茶馆", desc: "喝茶听书", district: "打箭炉" };
const snap = gameStore.getState();
afterEach(() => gameStore.setState(snap, true));

function setupStore({ situations = [], events = [] } = {}) {
  gameStore.setState({
    ...gameStore.getState(),
    time: 24 * 10 + 9,
    room: { name: "打箭炉", npcs: [] },
    innerRoomName: null,
    varTree: { 世界: { 据点局势: { 打箭炉: situations }, 事件录: events, 传闻: [] } },
    char: { money: 100, special: { 智谋: 5, 魅力: 5 } },
  }, false);
}

const render = () => renderToStaticMarkup(createElement(TeahouseScreen, {
  building: BUILDING, char: { money: 100 }, flags: [], time: 24 * 10 + 9, inline: true,
  onClose: () => {}, onListenRumor: () => {},
}));

describe("WO-26N 茶馆去重", () => {
  it("茶馆屏自身不渲染局势卡字样（共用条承担，绝无两处）", () => {
    setupStore({ situations: [{ id: "sit_herb_shortage", sinceDay: 9, expireDay: 12 }] });
    const html = render();
    expect(html).not.toContain("伤药紧俏");
    expect(html).not.toContain("此地局势");
  });

  it("听掌柜按钮存在且银两照常显示（基本交互回归）", () => {
    setupStore();
    const html = render();
    expect(html).toContain("听掌柜说几句");
    expect(html).toContain("银两 100 两");
  });
});
