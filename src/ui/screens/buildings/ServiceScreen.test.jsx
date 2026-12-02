// P0-2 表里双轨翻牌（WO-27A）：■模式风月档位名换 innerLabel（VENUE_SERVICE_DEFS
// 各档自带里层名），表层名不露；档位价/时辰行不变。
import { describe, it, expect, afterEach } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ServiceScreen from "./ServiceScreen.jsx";
import { sessionUiStore } from "../../../store/sessionUiStore.js";
import { vi } from "vitest";

// renderToStaticMarkup 走的是 useSyncExternalStore 的 getInitialState 快照——
// setState 改不动 SSR 读数，测试里把 useSessionUi 换成同步读当前态。
vi.mock("../../../store/sessionUiStore.js", async (importOriginal) => {
  const mod = await importOriginal();
  return { ...mod, useSessionUi: (sel) => sel(mod.sessionUiStore.getState()) };
});

// brothel_tiandu_huachi 命中 huachi_song（献哈达·听扎念古调 / 塞碎银·软榻偎怀喂酒）。
const BUILDING = { id: "brothel_tiandu_huachi", type: "restaurant", name: "花池", menuKey: "饭馆", desc: "" };

const render = () => renderToStaticMarkup(createElement(ServiceScreen, {
  building: BUILDING, char: { money: 500 }, time: 100, flags: [], inline: true,
  onClose: () => {}, onOrder: () => {}, onVenueService: () => {},
}));

afterEach(() => sessionUiStore.setState({ nsfwOn: true }));

describe("风月档位双轨名", () => {
  it("nsfwOn 时档位名换 innerLabel", () => {
    sessionUiStore.setState({ nsfwOn: true });
    const html = render();
    expect(html).toContain("塞碎银·软榻偎怀喂酒");
    expect(html).not.toContain("献哈达·听扎念古调");
  });

  it("表层模式显示表层档位名", () => {
    sessionUiStore.setState({ nsfwOn: false });
    const html = render();
    expect(html).toContain("献哈达·听扎念古调");
    expect(html).not.toContain("塞碎银·软榻偎怀喂酒");
  });
});
