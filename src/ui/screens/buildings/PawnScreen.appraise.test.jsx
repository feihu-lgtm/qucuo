// K5：当铺多一个「鉴宝 / 淘绝当」页签；未鉴定物不进质押单。
import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import PawnScreen from "./PawnScreen.jsx";

vi.mock("../../../app/hooks/useBuildingLens.js", () => ({ useBuildingLens: () => null }));

describe("当铺鉴宝页签", () => {
  it("页签写明待鉴件数；未鉴定的东西不出现在质押单里", () => {
    const inv = [{ id: "u1", name: "蒙尘旧兵", unidentified: true, sellPrice: 6 }, { id: "k1", name: "柴刀", sellPrice: 10, quality: "白" }];
    const html = renderToStaticMarkup(createElement(PawnScreen, {
      building: { district: "锦官城" }, char: { money: 50, special: {} }, inv, pledgedItems: [], inline: true,
      onClose: () => {}, onPledge: () => {}, onRedeem: () => {}, time: 240, flags: [],
    }));
    expect(html).toContain("鉴宝 / 淘绝当（1件待鉴）");
    expect(html).toContain("柴刀");
    expect(html).not.toContain("蒙尘旧兵");
  });
});
