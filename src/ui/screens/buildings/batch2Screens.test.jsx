// WO-26 第二批界面展示（renderToStaticMarkup）：马车行封锁置灰写原因、镖局停接告示、
// 赏金榜动态悬赏来由、寺院香客提示、武馆戒严学费注、戏园今日戏目。
import { describe, it, expect, afterEach } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { vi } from "vitest";
import TransportScreen, { RideRows } from "./TransportScreen.jsx";
import EscortScreen from "./EscortScreen.jsx";
import BountyScreen from "./BountyScreen.jsx";
import TempleScreen from "./TempleScreen.jsx";
import WuguanScreen from "./WuguanScreen.jsx";
import ServiceScreen from "./ServiceScreen.jsx";
import { gameStore } from "../../../store/gameStore.js";
import { routeStatus, routePrice } from "../../../domain/rules/livingWorld/buildingRules/transport.js";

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
const RIDE_DISTRICT = "鱼定村";
const withWorld = (situations, extra = {}) => {
  gameStore.setState({
    time: 24 * 10 + 9,
    room: { name: DISTRICT, npcs: [], items: [] },
    innerRoomName: null,
    varTree: { 世界: { 据点局势: { [DISTRICT]: situations }, ...extra } },
    char: { money: 500, hp: [80, 100], special: { 智谋: 5, 魅力: 5, 气运: 5 } },
    skills: {},
  });
};
const BLOCKADE = [{ id: "sit_road_blockade", sinceDay: 9, expireDay: 12 }];
const PILGRIM = [{ id: "sit_pilgrim_flow", sinceDay: 9, expireDay: 12 }];
const ALERT = [{ id: "sit_jianghu_alert", sinceDay: 9, expireDay: 12 }];

afterEach(() => {
  gameStore.setState({ varTree: {}, room: { name: DISTRICT, npcs: [], items: [] }, innerRoomName: null });
});

describe("马车行屏：封锁停运置灰写原因", () => {
  const building = { id: "transport_test", type: "transport", name: "顺风马车行", desc: "", district: RIDE_DISTRICT };
  const mapData = { 喇嘛庙: { name: "喇嘛庙" } };
  // 车马分页为交互分页，静态渲染直挂抽出的 RideRows（与屏内逐字同一组件）；routeStates 由结算同源的 routeStatus/routePrice 算出
  const renderScreen = () => {
    gameStore.setState({ room: { name: RIDE_DISTRICT, npcs: [], items: [] } });
    const st = gameStore.getState();
    const slice = { room: st.room, innerRoomName: st.innerRoomName, varTree: st.varTree, time: st.time };
    const stats = { 智谋: 5, 魅力: 5 };
    const hereLens = { district: RIDE_DISTRICT, situations: st.varTree?.世界?.据点局势?.[RIDE_DISTRICT] || [] };
    const destLens = { district: "喇嘛庙", situations: [] };
    const status = routeStatus(hereLens, destLens);
    const routeStates = { 喇嘛庙: { ...status, price: routePrice(5, status) } };
    return renderToStaticMarkup(createElement(RideRows, { destinations: ["喇嘛庙"], routeStates, money: 500, onTravel: () => {} }));
  };
  const blockadeAtRide = (sits) => {
    gameStore.setState({
      time: 24 * 10 + 9,
      room: { name: RIDE_DISTRICT, npcs: [], items: [] },
      innerRoomName: null,
      varTree: { 世界: { 据点局势: { [RIDE_DISTRICT]: sits } } },
      char: { money: 500, hp: [80, 100], special: { 智谋: 5, 魅力: 5, 气运: 5 } },
      skills: {},
    });
  };

  it("山道封锁时目的地按钮置灰并写原因（无封锁时可点）", () => {
    blockadeAtRide([]);
    const openHtml = renderScreen();
    expect(openHtml).toContain("喇嘛庙");
    expect(openHtml).not.toContain("山道封锁");
    blockadeAtRide(BLOCKADE);
    const html = renderScreen();
    expect(html).toContain("喇嘛庙");
    expect(html).toContain("山道封锁");
  });
});

describe("镖局屏：封锁期停接新镖告示", () => {
  const building = { id: "escort_test", type: "escort", name: "镇远镖局", desc: "", district: DISTRICT };
  it("山道封锁时出现停接告示，无局势时无告示", () => {
    withWorld(BLOCKADE);
    const html = renderToStaticMarkup(createElement(EscortScreen, {
      building, char: gameStore.getState().char, flags: [], questProgress: {}, currentRoom: { name: DISTRICT },
      onClose: () => {}, inline: true, onAcceptEscort: () => {}, time: 249,
    }));
    expect(html).toContain("封锁");
    withWorld([]);
    const clean = renderToStaticMarkup(createElement(EscortScreen, {
      building, char: gameStore.getState().char, flags: [], questProgress: {}, currentRoom: { name: DISTRICT },
      onClose: () => {}, inline: true, onAcceptEscort: () => {}, time: 249,
    }));
    expect(clean).not.toContain("暂停接新镖");
  });
});

describe("赏金榜屏：动态悬赏来由与领取", () => {
  const building = { id: "bounty_test", type: "bounty", name: "赏金榜", desc: "", district: DISTRICT };
  it("劫掠事件传到本据点后出现动态悬赏并写来由", () => {
    withWorld([], {
      事件录: [{ id: "ev_raid1", kind: "road", category: "J", summary: "黑风敲诈·道左伏兵", turn: 249, knownDistricts: [DISTRICT] }],
    });
    const html = renderToStaticMarkup(createElement(BountyScreen, {
      building, flags: [], questProgress: {}, onClose: () => {}, inline: true,
      onAcceptBounty: () => {}, onClaimBounty: () => {}, onAcceptDynamicBounty: () => {}, onClaimDynamicBounty: () => {},
      varTree: gameStore.getState().varTree,
    }));
    expect(html).toContain("动态悬赏");
    expect(html).toContain("来由");
    withWorld([]);
    const clean = renderToStaticMarkup(createElement(BountyScreen, {
      building, flags: [], questProgress: {}, onClose: () => {}, inline: true,
      onAcceptBounty: () => {}, onClaimBounty: () => {}, onAcceptDynamicBounty: () => {}, onClaimDynamicBounty: () => {},
      varTree: gameStore.getState().varTree,
    }));
    expect(clean).not.toContain("动态悬赏");
  });
});

describe("寺院屏：香客盈门祈福更灵", () => {
  const building = { id: "temple_test", type: "temple", name: "南无寺", desc: "", district: DISTRICT, karmaPerPray: 10, prayCost: 5 };
  it("香客盈门时祈福按钮旁有提示，无局势时无", () => {
    withWorld(PILGRIM);
    const html = renderToStaticMarkup(createElement(TempleScreen, {
      building, char: gameStore.getState().char, dao: { karma: 3 }, varTree: gameStore.getState().varTree,
      flags: [], time: 249, onClose: () => {}, inline: true, onPray: () => {}, onClinic: () => {},
    }));
    expect(html).toContain("香客盈门，祈福更灵");
    withWorld([]);
    const clean = renderToStaticMarkup(createElement(TempleScreen, {
      building, char: gameStore.getState().char, dao: { karma: 3 }, varTree: gameStore.getState().varTree,
      flags: [], time: 249, onClose: () => {}, inline: true, onPray: () => {}, onClinic: () => {},
    }));
    expect(clean).not.toContain("祈福更灵");
  });
});

describe("武馆屏：戒严学费上调注明", () => {
  const building = { id: "wuguan_test", type: "wuguan", name: "振威武馆", desc: "", district: DISTRICT, skillSet: "wuguan_basic" };
  it("江湖戒严时顶部出现学费说明", () => {
    withWorld(ALERT);
    const html = renderToStaticMarkup(createElement(WuguanScreen, {
      building, char: gameStore.getState().char, skills: {}, flags: [], questProgress: {},
      varTree: gameStore.getState().varTree, onClose: () => {}, inline: true, onBuySkill: () => {},
    }));
    expect(html).toContain("戒严");
    withWorld([]);
    const clean = renderToStaticMarkup(createElement(WuguanScreen, {
      building, char: gameStore.getState().char, skills: {}, flags: [], questProgress: {},
      varTree: gameStore.getState().varTree, onClose: () => {}, inline: true, onBuySkill: () => {},
    }));
    expect(clean).not.toContain("戒严");
  });
});

describe("戏园屏：今日戏目取材近事", () => {
  const building = { id: "venue_opera", type: "theater", name: "悦来戏楼", desc: "", district: DISTRICT, menuKey: "戏楼", serviceMenu: [{ name: "看折子戏", price: 10, buff: "魅力", desc: "看戏" }] };
  it("近事传到本据点后显示今日戏目（无事件时无今日戏目行）", () => {
    withWorld([], {
      事件录: [{ id: "ev_op1", kind: "编队冲突", text: "黑风寨游骑劫了商队，尘土飞扬", turn: 249, knownDistricts: [DISTRICT] }],
    });
    const html = renderToStaticMarkup(createElement(ServiceScreen, {
      building, char: gameStore.getState().char, time: 249, flags: [], onClose: () => {}, inline: true,
      onOrder: () => {}, varTree: gameStore.getState().varTree,
    }));
    expect(html).toContain("今日戏目");
    withWorld([]);
    const clean = renderToStaticMarkup(createElement(ServiceScreen, {
      building, char: gameStore.getState().char, time: 249, flags: [], onClose: () => {}, inline: true,
      onOrder: () => {}, varTree: gameStore.getState().varTree,
    }));
    expect(clean).not.toContain("今日戏目");
  });
});
