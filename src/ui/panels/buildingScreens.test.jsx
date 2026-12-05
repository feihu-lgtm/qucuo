import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { BUILDING_SCREENS } from "./buildingScreens.jsx";
import { BUILDING_TYPE } from "../../domain/data/buildings/qucuoBuildings.js";
import TradingScreen from "../screens/TradingScreen.jsx";
import EscortScreen from "../screens/buildings/EscortScreen.jsx";
import ForgeScreen from "../screens/buildings/ForgeScreen.jsx";
import JadeShopScreen from "../screens/buildings/JadeShopScreen.jsx";
import { dungeonPlugin } from "../plugins/dungeonPlugin.js";

vi.mock("../../domain/data/shops/qucuoShops.js", () => ({
  rollShopStock: vi.fn(() => null),
  buildShopInventory: vi.fn(() => ({ shopName: "测试商铺", items: [], currency: "money" })),
}));

// CenterPanel 打包 ctx 的最小替身：渲染函数只取字段、不真渲染。
function makeCtx(overrides = {}) {
  return {
    building: { type: BUILDING_TYPE.SHOP, name: "铺子" },
    char: { money: 100 }, time: 6, zoneTheme: {}, inv: [], skills: [], flags: [],
    questProgress: {}, dao: {}, mapData: {}, room: { name: "鱼定村", npcs: [] },
    innerRoomName: null, varTree: { 世界: {} }, queueCount: 0, effectiveSpecialNow: {},
    craftTab: "shop", tabs: vi.fn(() => null), isJade: false,
    runCommand: vi.fn(), captureUndo: vi.fn(), setDao: vi.fn(), setChar: vi.fn(),
    setInv: vi.fn(), addLog: vi.fn(), jotNote: vi.fn(), inspectItem: vi.fn(),
    setGambleStoneMinimized: vi.fn(), gambleNegotiation: null,
    deposit: 0, depositedAt: null, pledgedItems: [], sectMasterAffection: 0,
    closeBuilding: vi.fn(), openBasement: vi.fn(),
    ...overrides,
  };
}

// 契约：每种 BUILDING_TYPE 都在映射表里有登记，漏登记会在 CenterPanel 静默渲染空白。
describe("BUILDING_SCREENS 覆盖", () => {
  // DUNGEON-1：地宫插件禁用（VITE_QUCUO_DISABLE_DUNGEON=1）时 DUNGEON 不挂屏幕，其余类型照常必挂。
  it.each(Object.values(BUILDING_TYPE).filter((t) => t !== BUILDING_TYPE.DUNGEON || dungeonPlugin.enabled))("registers a screen for type %s", (type) => {
    expect(BUILDING_SCREENS[type], type).toBeTypeOf("function");
  });

  // 契约：映射表里没有 BUILDING_TYPE 以外的键——tradingShop/Basement 这类
  // 由独立状态驱动的屏不走表，也不会被误登记进来。
  it("contains no keys outside BUILDING_TYPE", () => {
    const known = new Set(Object.values(BUILDING_TYPE));
    for (const key of Object.keys(BUILDING_SCREENS)) {
      expect(known.has(key), key).toBe(true);
    }
  });
});

describe("店铺建筑专图", () => {
  it("在专图店铺的交易面板显示头图，普通交易不显示通用建筑图", () => {
    const renderShop = (id) => renderToStaticMarkup(BUILDING_SCREENS[BUILDING_TYPE.SHOP](makeCtx({
      building: { id, type: BUILDING_TYPE.SHOP, name: "雪域珍宝行", shopKey: "雪域珍宝行" },
    })));
    expect(renderShop("shop_dajianlu")).toContain('src="/art/building/shop_dajianlu.webp"');
    expect(renderShop("not_registered")).not.toContain("/art/building/");
  });
});

// 契约：镖局是双形态——无 shopKey 走护镖任务屏（EscortScreen），
// 带 shopKey 的镖局卖防身器，走商店屏（TradingScreen）。
describe("ESCORT 分支", () => {
  it("renders EscortScreen for an escort without shopKey", () => {
    const el = BUILDING_SCREENS[BUILDING_TYPE.ESCORT](makeCtx({
      building: { type: BUILDING_TYPE.ESCORT, name: "镖局" },
    }));

    expect(el.type).toBe(EscortScreen);
  });

  it("renders TradingScreen for an escort with shopKey", () => {
    const el = BUILDING_SCREENS[BUILDING_TYPE.ESCORT](makeCtx({
      building: { type: BUILDING_TYPE.ESCORT, name: "镖局", shopKey: "escort_shop" },
    }));

    expect(el.type).toBe(TradingScreen);
  });
});

// 契约：现货+定制双页签铺子——craftTab==="shop" 给现货 TradingScreen，
// 否则按 isJade 分流到 JadeShopScreen/ForgeScreen 定制页。
describe("craft 双页签", () => {
  const forgeBuilding = { type: BUILDING_TYPE.SMITHY, name: "铁铺", shopKey: "smithy", craft: "forge" };

  it("shows the trading screen on the shop tab", () => {
    const el = BUILDING_SCREENS[BUILDING_TYPE.SMITHY](makeCtx({
      building: forgeBuilding, craftTab: "shop",
    }));

    expect(el.props.children[1].type).toBe(TradingScreen);
  });

  it("shows ForgeScreen on the craft tab for a non-jade building", () => {
    const el = BUILDING_SCREENS[BUILDING_TYPE.SMITHY](makeCtx({
      building: forgeBuilding, craftTab: "craft", isJade: false,
    }));

    expect(el.props.children[1].type).toBe(ForgeScreen);
  });

  it("shows JadeShopScreen on the craft tab for a jade building", () => {
    const el = BUILDING_SCREENS[BUILDING_TYPE.SHOP](makeCtx({
      building: { type: BUILDING_TYPE.SHOP, name: "玉器铺", shopKey: "jade", craft: "jade" },
      craftTab: "craft", isJade: true,
    }));

    expect(el.props.children[1].type).toBe(JadeShopScreen);
  });
});

// Review F1：INN 键单注册不覆盖——inn_paoma_grand 必须走 PaomaServiceScreen 分流（含际遇按钮）。
describe("F1/F3 客栈服务分流", () => {
  it("inn_paoma_grand 的屏含际遇与喂料/暖汤分流、对象键无重复定义", async () => {
    const src = (await import("node:fs")).readFileSync(new URL("./buildingScreens.jsx", import.meta.url), "utf8");
    const innKeys = src.match(/\[BUILDING_TYPE\.INN\]/g) || [];
    expect(innKeys.length).toBe(1);
    const screenSrc = (await import("node:fs")).readFileSync(new URL("../screens/buildings/PaomaServiceScreen.jsx", import.meta.url), "utf8");
    // F3：浴阁/马厩也出际遇按钮（isInn || isBath || isStable）。
    expect(screenSrc).toContain("isInn || isBath || isStable");
    expect(screenSrc).toContain("客栈暖汤浴阁");
    expect(screenSrc).toContain("客栈后院大马厩");
    // 住宿控件不回缺：普通客房/上等厢房与大客栈同在。
    expect(screenSrc).toContain("普通客房");
    expect(screenSrc).toContain("上等厢房");
  });
});

// paoma_caidan_discount 死旗消费点（第1波止血包）：跑马集市全场八折——
// 旗标到手后 repCoef 乘 0.8（显示价与实付同源），未到手原价。
describe("跑马集市彩蛋八折", () => {
  const paomaCtx = (flags) => makeCtx({
    building: { type: BUILDING_TYPE.SHOP, name: "跑马集市", shopKey: "跑马集市" },
    flags,
  });

  it("有 paoma_caidan_discount 旗标时 repCoef 八折并挂彩旗情面标签", () => {
    const el = BUILDING_SCREENS[BUILDING_TYPE.SHOP](paomaCtx(["paoma_caidan_discount"]));
    expect(el.props.repCoef).toBeCloseTo(0.8);
    expect(el.props.priceNotes).toContain("彩旗情面·全场八折");
  });

  it("无旗标原价，别家商铺也不吃这面彩旗", () => {
    expect(BUILDING_SCREENS[BUILDING_TYPE.SHOP](paomaCtx([])).props.repCoef).toBe(1);
    const other = BUILDING_SCREENS[BUILDING_TYPE.SHOP](makeCtx({
      building: { type: BUILDING_TYPE.SHOP, name: "雪域珍宝行", shopKey: "雪域珍宝行" },
      flags: ["paoma_caidan_discount"],
    }));
    expect(other.props.repCoef).toBe(1);
    expect(other.props.priceNotes).not.toContain("彩旗情面·全场八折");
  });
});
