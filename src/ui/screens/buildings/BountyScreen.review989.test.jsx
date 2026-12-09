// Devin Review #989 回归：说书人写了事由之后，官府悬赏卡上「要击败几个、在哪出没」的事实行照样在。
import { afterEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import BountyScreen from "./BountyScreen.jsx";
import { gameStore } from "../../../store/gameStore.js";
import { commissionTextStore, putCommissionTexts } from "../../../store/commissionTextStore.js";

vi.mock("../../../app/hooks/useBuildingLens.js", () => ({ useBuildingLens: () => null }));
// 服务端渲染读不到 zustand 的后续写入：现写文字直接读存储当下的值
vi.mock("../../../store/commissionTextStore.js", async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, useCommissionTexts: (selector) => selector(actual.commissionTextStore.getState()) };
});
vi.mock("../../hooks/useBoardTexts.js", async () => {
  const { commissionTextStore } = await import("../../../store/commissionTextStore.js");
  return { useBoardTexts: () => commissionTextStore.getState().texts };
});

const render = () => renderToStaticMarkup(createElement(BountyScreen, {
  building: { id: "bounty_test", type: "bounty", name: "官府告示栏", district: "打箭炉" },
  flags: [], questProgress: {}, onClose: () => {}, inline: true,
  onAcceptBounty: () => {}, onClaimBounty: () => {}, onAcceptDynamicBounty: () => {}, onClaimDynamicBounty: () => {},
  varTree: {},
}));

afterEach(() => commissionTextStore.setState({ texts: {}, boards: {} }));

describe("官府悬赏卡（Review 修）", () => {
  it("事由写成之后，要击败几个、出没在哪的事实行仍显示", () => {
    gameStore.setState({ time: 240, room: { name: "打箭炉", npcs: [], items: [] }, varTree: {}, flags: [], questProgress: {}, inv: [], char: { money: 0, special: {} } });
    putCommissionTexts([{ id: "bounty_wolves3", title: "狼患", reason: "大草甸上的牧人这个月折了七只羊。" }]);
    const html = render();
    expect(html).toContain("大草甸上的牧人这个月折了七只羊。");
    expect(html).toContain("击败「野狼」 3 个");
    expect(html).toContain("出没在大草甸一带");
  });

  it("事由没写成时只显示事实行，不空出一行", () => {
    gameStore.setState({ time: 240, room: { name: "打箭炉", npcs: [], items: [] }, varTree: {}, flags: [], questProgress: {}, inv: [], char: { money: 0, special: {} } });
    const html = render();
    expect(html).toContain("击败「野狼」 3 个");
    expect(html).not.toContain("<div></div>");
  });
});
