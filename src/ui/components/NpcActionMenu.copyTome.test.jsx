// @vitest-environment jsdom
// LORE-1b 借阅抄录卡（Review 修）：原生 <button type="button">，可 Tab 聚焦、Enter/空格由浏览器原生触发 click。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import NpcActionMenu from "./NpcActionMenu.jsx";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});

const noop = () => {};
let host, root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

describe("借阅抄录卡的键盘可达", () => {
  it("是原生按钮：可聚焦、点击（Enter/空格的原生激活）交给抄录处理器并关菜单", () => {
    const onCopyTome = vi.fn();
    const onClose = vi.fn();
    const npc = { name: "苏酥", id: "resident_su_su" };
    act(() => root.render(<NpcActionMenu npc={npc} inv={[]} onClose={onClose} onTalk={noop} onGift={noop} onDuel={noop} onSteal={noop} onLook={noop} onLearnSkill={noop}
      tomeCopy={{ scrollId: "shu", title: "《三江天烹录·蜀卷》", cost: 30, hours: 6 }} onCopyTome={onCopyTome} />));
    const card = [...document.querySelectorAll(".npc-action-card")].find((el) => el.textContent.includes("借阅抄录"));
    expect(card.tagName).toBe("BUTTON");
    expect(card.getAttribute("type")).toBe("button");
    card.focus();
    expect(document.activeElement).toBe(card);
    act(() => card.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(onCopyTome).toHaveBeenCalledWith(npc);
    expect(onClose).toHaveBeenCalled();
  });
  it("Enter 键：按钮的原生激活路径（表单外 button 的 click）由同一 onClick 处理", () => {
    const onCopyTome = vi.fn();
    act(() => root.render(<NpcActionMenu npc={{ name: "苏酥", id: "resident_su_su" }} inv={[]} onClose={noop} onTalk={noop} onGift={noop} onDuel={noop} onSteal={noop} onLook={noop} onLearnSkill={noop}
      tomeCopy={{ scrollId: "shu", title: "《三江天烹录·蜀卷》", cost: 30, hours: 6 }} onCopyTome={onCopyTome} />));
    const card = [...document.querySelectorAll("button.npc-action-card")].find((el) => el.textContent.includes("借阅抄录"));
    card.focus();
    // jsdom 不模拟键盘激活；浏览器里 Enter 在聚焦的 <button> 上派发的就是这次 click
    act(() => card.click());
    expect(onCopyTome).toHaveBeenCalledTimes(1);
  });
});
