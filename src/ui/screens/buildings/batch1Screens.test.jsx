// 建筑接入活世界·第一批界面展示（renderToStaticMarkup）：
// 客栈住店/医馆治伤显示局势调整价并注来由；拍卖行掘藏事件传到本地后出加拍区。
import { describe, it, expect, afterEach } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import InnScreen from "./InnScreen.jsx";
import AuctionScreen from "./AuctionScreen.jsx";
import { gameStore } from "../../../store/gameStore.js";
import { vi } from "vitest";

// renderToStaticMarkup 的 useSyncExternalStore 拿的是初始快照——把 useBuildingLens
// 换成同步读当前态的同一 lensFor 口径（与线上同一条 app 层路径，只是不走 React 缓存）。
vi.mock("../../../app/hooks/useBuildingLens.js", async () => {
  const { lensFor } = await import("../../../app/buildingWorld.js");
  const { selectEffectiveStats } = await import("../../../features/stats/logic.js");
  return {
    useBuildingLens: (building) => {
      if (!building) return null;
      const s = gameStore.getState();
      const stats = selectEffectiveStats(s)?.effectiveSpecialNow || s.char?.special || {};
      return lensFor({ time: s.time, varTree: s.varTree, room: s.room, innerRoomName: s.innerRoomName }, building, stats);
    },
  };
});

const DISTRICT = "打箭炉";
const withWorld = (situations) => {
  gameStore.setState({
    time: 24 * 10 + 9,
    room: { name: DISTRICT, npcs: [], items: [] },
    innerRoomName: null,
    varTree: { 世界: { 据点局势: { [DISTRICT]: situations } } },
    char: { money: 500, hp: [50, 100], special: { 智谋: 5, 魅力: 5, 气运: 5 } },
    skills: {},
  });
};
const GRAIN = [{ id: "sit_grain_cheap", sinceDay: 9, expireDay: 12 }];

afterEach(() => {
  gameStore.setState({ varTree: {}, room: { name: DISTRICT, npcs: [], items: [] }, innerRoomName: null });
});

describe("客栈屏：局势价展示", () => {
  const inn = { id: "inn_test", type: "inn", name: "康定客栈", innPrice: 10, desc: "", district: DISTRICT };
  const renderInn = () => renderToStaticMarkup(createElement(InnScreen, {
    building: inn, char: gameStore.getState().char, skills: {}, time: 249, varTree: gameStore.getState().varTree,
    flags: [], onClose: () => {}, onRest: () => {}, onHeal: () => {}, onClinic: () => {}, inline: true,
  }));

  it("粮米平价时普通客房显示下调后的价格（无局势回归 10 两）", () => {
    withWorld(GRAIN);
    const html = renderInn();
    // 粮米平价 food×0.85：10 两 → 9 两（智谋魅力 5 的议价削价只吃溢价，折价不受影响）
    expect(html).toContain("普通客房（9两）");
    expect(html).toContain("粮米平价");
    withWorld([]);
    expect(renderInn()).toContain("普通客房（10两）");
  });
});

describe("拍卖屏：掘藏加拍", () => {
  const auction = { id: "auction_test", type: "auction", name: "宝丰拍卖行", desc: "", district: DISTRICT };
  const renderAuction = () => renderToStaticMarkup(createElement(AuctionScreen, {
    building: auction, char: gameStore.getState().char, inv: [], onClose: () => {}, inline: true,
    onWin: () => {}, onExtraWin: () => {},
  }));

  it("掘藏类事件传到本据点时出现加拍区并注来由；无事件时没有", () => {
    withWorld([]);
    // 无事件：无加拍
    expect(renderAuction()).not.toContain("【加拍】");
    // 掘藏事件已传到本据点（事件录）
    gameStore.setState({
      varTree: { 世界: { 事件录: [{ id: "ev_dig1", title: "苯门掘藏队挖出前朝伏藏", text: "琼隆古墟掘藏出土一批伏藏", turn: 9, knownDistricts: [DISTRICT] }] } },
    });
    const html = renderAuction();
    expect(html).toContain("【加拍】");
    expect(html).toContain("天铁九股黑杵");
    expect(html).toContain("来由");
  });
});
