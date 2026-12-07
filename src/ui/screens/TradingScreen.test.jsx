// P0-2 表里双轨翻牌（WO-27A）：■模式下黑市货品名/端详文换 inner 层——
// 只换展示不换身份（name 仍是表层名，onBuy 入包/inspect 缓存键按表层走）；
// 锁柜货渲染 nightHint（鬼灯未燃·入夜开柜）。
import { describe, it, expect, afterEach } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import TradingScreen from "./TradingScreen.jsx";
import { sessionUiStore } from "../../store/sessionUiStore.js";
import { vi } from "vitest";
import { quoteSell, sellToNpcCarry } from "../../domain/rules/npc/npcTradeFlow.js";

// renderToStaticMarkup 走的是 useSyncExternalStore 的 getInitialState 快照——
// setState 改不动 SSR 读数，测试里把 useSessionUi 换成同步读当前态。
vi.mock("../../store/sessionUiStore.js", async (importOriginal) => {
  const mod = await importOriginal();
  return { ...mod, useSessionUi: (sel) => sel(mod.sessionUiStore.getState()) };
});

const GOODS = [
  { name: "天竺暖肌膏", category: "misc", quality: "蓝", buyPrice: 60, sellPrice: 30,
    desc: "天竺暖肌膏：温养肌肤的表层描述。",
    innerName: "天竺欢喜酥", innerDesc: "天竺欢喜酥：蜜蜡色膏体带着异香。" },
  { name: "孔雀胆封喉吹箭", category: "weapon", quality: "紫", buyPrice: 500,
    notForSale: true, nightHint: "鬼灯未燃·入夜开柜" },
];

// vnode 遍历：TradingScreen(props) 直调得到可点 vnode 树（useSessionUi 已换同步读）。
function* walk(node) {
  if (node == null || typeof node !== "object") return;
  if (Array.isArray(node)) { for (const n of node) yield* walk(n); return; }
  yield node;
  yield* walk(node.props?.children);
}
function textOf(node) {
  let out = "";
  const rec = (n) => {
    if (n == null || n === false || n === true) return;
    if (typeof n === "string" || typeof n === "number") { out += n; return; }
    if (Array.isArray(n)) { n.forEach(rec); return; }
    rec(n.props?.children);
  };
  rec(node);
  return out;
}
// 显示文本为 label 且可点（onClick）的货名 span——即玩家真实点击的那个目标。
const clickable = (vnode, label) => [...walk(vnode)].find((n) =>
  typeof n.props?.onClick === "function" && textOf(n) === label);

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

  it("真点击端详：名字传表层身份键，extra 与描述随显示层", () => {
    const props = { inline: true, shopName: "渡鸦暗市", shopItems: GOODS, playerInv: [],
      playerMoney: 500, playerWit: 5, repCoef: 1, onBuy: () => {}, onSell: () => {},
      onClose: () => {}, onInspect: vi.fn() };

    // ■模式：界面显示里层名，点它——inspect 仍收表层名 + 分层标记 + 里层描述。
    sessionUiStore.setState({ nsfwOn: true });
    const vnodeOn = TradingScreen(props);
    const spanOn = clickable(vnodeOn, "天竺欢喜酥");
    expect(spanOn).toBeTruthy();
    spanOn.props.onClick();
    expect(props.onInspect).toHaveBeenCalledTimes(1);
    const [kindOn, nameOn, extraOn, itemOn] = props.onInspect.mock.calls[0];
    expect(kindOn).toBe("item");
    expect(nameOn).toBe("天竺暖肌膏");
    expect(extraOn).toBe("里");
    expect(itemOn.desc).toBe(GOODS[0].innerDesc);

    // 表层模式：同一件货 extra 为 null、描述表层——两端详缓存不串层。
    props.onInspect.mockClear();
    sessionUiStore.setState({ nsfwOn: false });
    const vnodeOff = TradingScreen(props);
    const spanOff = clickable(vnodeOff, "天竺暖肌膏");
    expect(spanOff).toBeTruthy();
    spanOff.props.onClick();
    const [kindOff, nameOff, extraOff, itemOff] = props.onInspect.mock.calls[0];
    expect(kindOff).toBe("item");
    expect(nameOff).toBe("天竺暖肌膏");
    expect(extraOff).toBeNull();
    expect(itemOff.desc).toBe(GOODS[0].desc);
  });
});

describe("锁柜 nightHint", () => {
  it("notForSale 货品把 nightHint 摆进徽标", () => {
    const html = render();
    expect(html).toContain("鬼灯未燃·入夜开柜");
  });
});

describe("队友与好感度折扣摘要徽标", () => {
  it("传入 discountSummary 时在头栏渲染，空串不渲染", () => {
    const htmlWith = render({ discountSummary: "队友 8 折 · 好感 7 折" });
    expect(htmlWith).toContain("队友 8 折 · 好感 7 折");
    const htmlWithout = render({ discountSummary: "" });
    expect(htmlWithout).not.toContain("队友 8 折");
  });
});

describe("卖出展示价与 quoteSell 实收封顶一致", () => {
  it("传入 quoteSellItem 时按封顶后实收价展示，不显示未封顶虚高价", () => {
    const compNpc = { id: "comp_bai", name: "白栖雪", companion: true, carriedItems: [] };
    const blade = { id: "p_blade", name: "铁刀", category: "weapon", quality: "蓝", buyPrice: 200, sellPrice: 100 };
    const expected = sellToNpcCarry(compNpc, blade, { affection: 100, isCompanion: true }).price;
    expect(expected).toBe(96);
    const html = render({
      playerInv: [blade],
      sellCoef: 1.65,
      quoteSellItem: (item) => quoteSell(compNpc, item, 100, { isCompanion: true }),
    });
    expect(html).toContain(`售 ${expected}两`);
    expect(html).not.toContain("售 165两");
  });
});
