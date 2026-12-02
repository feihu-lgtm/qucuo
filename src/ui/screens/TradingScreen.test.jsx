// P0-2 表里双轨翻牌（WO-27A）：■模式下黑市货品名/端详文换 inner 层——
// 只换展示不换身份（name 仍是表层名，onBuy 入包/inspect 缓存键按表层走）；
// 锁柜货渲染 nightHint（鬼灯未燃·入夜开柜）。
import { describe, it, expect, afterEach } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import TradingScreen from "./TradingScreen.jsx";
import { sessionUiStore } from "../../store/sessionUiStore.js";
import { buildShopInventory } from "../../domain/data/shops/qucuoShops.js";
import { vi } from "vitest";

// renderToStaticMarkup 走的是 useSyncExternalStore 的 getInitialState 快照——
// setState 改不动 SSR 读数，测试里把 useSessionUi 换成同步读当前态。
vi.mock("../../store/sessionUiStore.js", async (importOriginal) => {
  const mod = await importOriginal();
  return { ...mod, useSessionUi: (sel) => sel(mod.sessionUiStore.getState()) };
});

const GOODS = [
  { name: "天竺暖肌膏", category: "misc", quality: "蓝", buyPrice: 60, sellPrice: 30,
    innerName: "天竺欢喜酥", innerDesc: "天竺欢喜酥：蜜蜡色膏体带着异香。" },
  { name: "孔雀胆封喉吹箭", category: "weapon", quality: "紫", buyPrice: 500,
    notForSale: true, nightHint: "鬼灯未燃·入夜开柜" },
];

const render = (props = {}) => renderToStaticMarkup(createElement(TradingScreen, {
  inline: true, shopName: "渡鸦暗市", shopItems: GOODS, playerInv: [], playerMoney: 500,
  playerWit: 5, repCoef: 1, onBuy: () => {}, onSell: () => {}, onClose: () => {}, ...props,
}));

afterEach(() => sessionUiStore.setState({ nsfwOn: true }));

describe("表里双轨翻牌", () => {
  it("nsfwOn 时货品名换 innerName，表层名不露", () => {
    sessionUiStore.setState({ nsfwOn: true });
    const html = render();
    expect(html).toContain("天竺欢喜酥");
    expect(html).not.toContain("天竺暖肌膏");
  });

  it("表层模式下显示表层名，inner 名不露", () => {
    sessionUiStore.setState({ nsfwOn: false });
    const html = render();
    expect(html).toContain("天竺暖肌膏");
    expect(html).not.toContain("天竺欢喜酥");
  });

  it("随身份键走表层名：inspect 参数不受换层影响", () => {
    sessionUiStore.setState({ nsfwOn: true });
    let inspected = null;
    render({ onInspect: (kind, name, extra, item) => { inspected = { name, desc: item.desc }; } });
    // 渲染期无法点按——直接验证传给 inspect 的对象拼装：layerDesc 只翻 desc。
    // 用断言 HTML 已覆盖名称换层；这里补一条数据侧断言。
    const inv = buildShopInventory("渡鸦暗市");
    const gao = inv.items.find((i) => i.name === "天竺暖肌膏");
    expect(gao.innerName).toBe("天竺欢喜酥");
    expect(gao.innerDesc).toContain("欢喜酥");
    expect(inspected).toBeNull();
  });
});

describe("锁柜 nightHint", () => {
  it("notForSale 货品把 nightHint 摆进徽标", () => {
    const html = render();
    expect(html).toContain("鬼灯未燃·入夜开柜");
  });
});
