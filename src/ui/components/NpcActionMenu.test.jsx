// B02：切磋入口排除自己人——队伍同伴（npc.companion）、已解锁同伴（companionUnlocked）、
// 随从（servantOf）的切磋卡收着，按生死战惯例给 deterministic 原因，不无声隐藏。
import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import NpcActionMenu from "./NpcActionMenu.jsx";

const noop = () => {};
const menu = (props = {}) => renderToStaticMarkup(createElement(NpcActionMenu, {
  npc: { name: "素商", brief: "夜泊的琴师" }, inv: [],
  onClose: noop, onTalk: noop, onGift: noop, onDuel: noop, onSteal: noop, onLook: noop, onLearnSkill: noop,
  ...props,
}));

describe("B02 自己人不切磋", () => {
  it("随行同伴的切磋卡禁用并给原因", () => {
    const html = menu({ npc: { name: "雪豹", companion: true, brief: "雪山灵兽" } });
    expect(html).toContain("自己人在列");
    expect(html).not.toContain("以武会友");
  });

  it("已解锁同伴名册（companionUnlocked）同样收着", () => {
    const html = menu({ companionUnlocked: true });
    expect(html).toContain("自己人在列");
  });

  it("servantOf 随从同样收着", () => {
    const html = menu({ npc: { name: "铁伯", servantOf: "player", brief: "机关人偶" } });
    expect(html).toContain("自己人在列");
  });

  it("路人切磋照常开放", () => {
    const html = menu();
    expect(html).toContain("以武会友，点到为止");
    expect(html).not.toContain("自己人在列");
  });
});
