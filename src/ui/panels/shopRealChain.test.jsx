// 真实链路回归（Review「先改再合」）：不 mock qucuoShops——BUILDING_SCREENS[SHOP]
// 的 shopScreen 合并 nightHint/repCoef 后交真实货单给 TradingScreen，本文件
// 走 vnode 真点「购买」断言实扣，而不是只断言系数。useSessionUi 只换成同步读
// 当前 store 态（SSR 快照），sessionUiStore 本身不 mock——切 ■ 用真 setState。
import { describe, it, expect, vi, afterEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { BUILDING_SCREENS } from "./buildingScreens.jsx";
import { BUILDING_TYPE } from "../../domain/data/buildings/qucuoBuildings.js";
import TradingScreen from "../screens/TradingScreen.jsx";
import ServiceScreen from "../screens/buildings/ServiceScreen.jsx";
import { sessionUiStore } from "../../store/sessionUiStore.js";

vi.mock("../../store/sessionUiStore.js", async (importOriginal) => {
  const mod = await importOriginal();
  return { ...mod, useSessionUi: (sel) => sel(mod.sessionUiStore.getState()) };
});

function makeCtx(overrides = {}) {
  return {
    building: { type: BUILDING_TYPE.SHOP, name: "铺子" },
    char: { money: 10000 }, time: 6, zoneTheme: {}, inv: [], skills: [], flags: [],
    questProgress: {}, dao: {}, mapData: {}, room: { name: "鱼定村", npcs: [] },
    innerRoomName: null, varTree: { 世界: {} }, queueCount: 0, effectiveSpecialNow: {},
    craftTab: "shop", tabs: vi.fn(() => null), isJade: false, companionState: {},
    // runCommand 真执行结算体——买/卖实扣链路的最后一公里在这。
    runCommand: vi.fn((_kind, fn) => fn?.()), captureUndo: vi.fn(), setDao: vi.fn(), setChar: vi.fn(),
    setInv: vi.fn(), addLog: vi.fn(), jotNote: vi.fn(), inspectItem: vi.fn(),
    setGambleStoneMinimized: vi.fn(), gambleNegotiation: null,
    deposit: 0, depositedAt: null, pledgedItems: [], sectMasterAffection: 0,
    closeBuilding: vi.fn(), openBasement: vi.fn(),
    handleBlackMarketService: vi.fn(), handleServiceOrder: vi.fn(), handleVenueService: vi.fn(),
    ...overrides,
  };
}

// vnode 遍历助手：TradingScreen(props) 直接调用得到可点 vnode 树。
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
const findScreen = (el, type) => {
  for (const n of walk(el)) if (n.type === type) return n;
  return null;
};
// 含某货名的交易行（mobile-trading-item 是 TradingScreen 每行的固定 className）。
const itemRow = (vnode, name) => [...walk(vnode)].find((n) =>
  typeof n.props?.className === "string" && n.props.className.includes("mobile-trading-item")
  && textOf(n).includes(name));
const clickIn = (row, label) => {
  const btn = [...walk(row)].find((n) => typeof n.props?.onClick === "function" && textOf(n) === label);
  btn?.props.onClick();
  return btn;
};

afterEach(() => sessionUiStore.setState({ nsfwOn: true }));

describe("跑马集市八折实扣（真实链路）", () => {
  const paoma = (flags) => makeCtx({
    building: { type: BUILDING_TYPE.SHOP, name: "跑马集市", shopKey: "跑马集市" },
    flags,
  });

  it("彩旗在手：点「购买」实扣折后价，不是只改系数", () => {
    const ctx = paoma(["paoma_caidan_discount"]);
    const el = BUILDING_SCREENS[BUILDING_TYPE.SHOP](ctx);
    const trading = findScreen(el, TradingScreen);
    expect(trading).toBeTruthy();
    const target = trading.props.shopItems.find((i) => !i.notForSale && !i.displayOnly);
    expect(target).toBeTruthy();
    const expected = Math.max(1, Math.ceil(target.buyPrice * 0.8));

    const vnode = TradingScreen(trading.props);
    const row = itemRow(vnode, target.name);
    expect(row).toBeTruthy();
    // 折后价与「原价」标记同屏出现。
    expect(textOf(row)).toContain(`${expected}两`);
    expect(textOf(row)).toContain(`原价${target.buyPrice}`);
    expect(clickIn(row, "购买")).toBeTruthy();

    expect(ctx.setChar).toHaveBeenCalledTimes(1);
    expect(ctx.setChar.mock.calls[0][0]({ money: 10000 }).money).toBe(10000 - expected);
    const logged = ctx.addLog.mock.calls.flatMap(([entries]) => entries || []).map((l) => l.text).join("");
    expect(logged).toContain(`花费${expected}两`);
  });

  it("同一面彩旗进别家店：雪域珍宝行照扣原价", () => {
    const ctx = makeCtx({
      building: { type: BUILDING_TYPE.SHOP, name: "雪域珍宝行", shopKey: "雪域珍宝行" },
      flags: ["paoma_caidan_discount"],
    });
    const el = BUILDING_SCREENS[BUILDING_TYPE.SHOP](ctx);
    const trading = findScreen(el, TradingScreen);
    const target = trading.props.shopItems.find((i) => !i.notForSale && !i.displayOnly);
    expect(target).toBeTruthy();

    const vnode = TradingScreen(trading.props);
    const row = itemRow(vnode, target.name);
    expect(clickIn(row, "购买")).toBeTruthy();
    expect(ctx.setChar).toHaveBeenCalledTimes(1);
    // 智谋 5 → 无智谋折；无彩旗情面 → repCoef 1：实扣等于货单 buyPrice。
    expect(ctx.setChar.mock.calls[0][0]({ money: 10000 }).money).toBe(10000 - target.buyPrice);
  });
});

describe("■模式翻层（真 store）", () => {
  const ravenCtx = (overrides = {}) => makeCtx({
    building: { type: BUILDING_TYPE.SHOP, name: "渡鸦暗市", shopKey: "渡鸦暗市" },
    ...overrides,
  });

  it("切 ■ 后货名翻里层，卖货栏同步翻层", () => {
    sessionUiStore.setState({ nsfwOn: true });
    const ctx = ravenCtx({
      inv: [{ name: "私货表层名", sellPrice: 30, quality: "蓝", innerName: "私货里层名", innerDesc: "里层描述" }],
    });
    const html = renderToStaticMarkup(BUILDING_SCREENS[BUILDING_TYPE.SHOP](ctx));
    // 店里陈列翻里层（渡鸦暗市真实货单带 innerName/innerDesc）。
    expect(html).toContain("天竺欢喜酥");
    expect(html).not.toContain("天竺暖肌膏");
    // 卖货栏同一把尺：玩家背包里的双轨物品也翻里层。
    expect(html).toContain("私货里层名");
    expect(html).not.toContain("私货表层名");
  });

  it("表层模式两侧都不露里层名", () => {
    sessionUiStore.setState({ nsfwOn: false });
    const ctx = ravenCtx({
      inv: [{ name: "私货表层名", sellPrice: 30, quality: "蓝", innerName: "私货里层名", innerDesc: "里层描述" }],
    });
    const html = renderToStaticMarkup(BUILDING_SCREENS[BUILDING_TYPE.SHOP](ctx));
    expect(html).toContain("天竺暖肌膏");
    expect(html).toContain("私货表层名");
    expect(html).not.toContain("天竺欢喜酥");
    expect(html).not.toContain("私货里层名");
  });

  it("风月档位名同步翻里层（venueOr → ServiceScreen 真实分流）", () => {
    const ctx = makeCtx({
      building: { id: "inn_tiandu_huachi", type: BUILDING_TYPE.INN, name: "花池客栈" },
    });
    const el = BUILDING_SCREENS[BUILDING_TYPE.INN](ctx);
    expect(findScreen(el, ServiceScreen)).toBeTruthy();
    sessionUiStore.setState({ nsfwOn: true });
    const on = renderToStaticMarkup(el);
    expect(on).toContain("红毯暖阁·红倌春宵留宿");
    expect(on).not.toContain("红毯暖阁·听涛安睡");
    sessionUiStore.setState({ nsfwOn: false });
    const off = renderToStaticMarkup(BUILDING_SCREENS[BUILDING_TYPE.INN](makeCtx({
      building: { id: "inn_tiandu_huachi", type: BUILDING_TYPE.INN, name: "花池客栈" },
    })));
    expect(off).toContain("红毯暖阁·听涛安睡");
    expect(off).not.toContain("红毯暖阁·红倌春宵留宿");
  });
});

describe("白天渡鸦暗市锁柜（真实链路）", () => {
  const raven = (time) => makeCtx({
    building: { type: BUILDING_TYPE.SHOP, name: "渡鸦暗市", shopKey: "渡鸦暗市" },
    time,
  });

  it("白昼：nightOnly 货显示「鬼灯未燃·入夜开柜」且行内没有购买入口", () => {
    const ctx = raven(10); // hour>=18 或 <6 才开柜；10 是白昼
    const el = BUILDING_SCREENS[BUILDING_TYPE.SHOP](ctx);
    const html = renderToStaticMarkup(el);
    expect(html).toContain("鬼灯未燃·入夜开柜");

    const trading = findScreen(el, TradingScreen);
    const vnode = TradingScreen(trading.props);
    const row = itemRow(vnode, "孔雀胆封喉吹箭");
    expect(row).toBeTruthy();
    expect(textOf(row)).toContain("鬼灯未燃·入夜开柜");
    // 锁柜行不渲染购买按钮——点不到就是买不了。
    expect(clickIn(row, "购买")).toBeUndefined();
    expect(ctx.setChar).not.toHaveBeenCalled();
  });

  it("入夜：同一货名行恢复购买入口（对照）", () => {
    const el = BUILDING_SCREENS[BUILDING_TYPE.SHOP](raven(20));
    const trading = findScreen(el, TradingScreen);
    const vnode = TradingScreen(trading.props);
    const row = itemRow(vnode, "孔雀胆封喉吹箭");
    expect(row).toBeTruthy();
    expect(clickIn(row, "购买")).toBeTruthy();
  });
});
