// @vitest-environment jsdom
// 切片 1 三栏接入：手机端天地栏也挂「食客」面（Review 修），选客 → 灶台上菜走处理器。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gameStore } from "../../../store/gameStore.js";
import { KitchenLeftColumn, KitchenRightColumn } from "./KitchenColumns.jsx";
import { kitchenSelection } from "./kitchenSelection.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// jsdom 下 import.meta.url 不是 file:，文案加载器改从仓库相对路径读同一份文案。
vi.mock("../../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});

let host, root;
beforeEach(() => {
  host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host);
  kitchenSelection.getState().reset();
  gameStore.setState({
    time: 24 * 3 + 11, inv: ["牦牛腱子肉", "贡措海盐"], char: { ...gameStore.getState().char, special: {} },
    room: { name: "鱼定村", npcs: [{ name: "老孙", pursuitInnerRoom: "老孙饭馆" }] }, innerRoomName: "老孙饭馆",
    varTree: { 世界: { 驻灶: { active: true, venueId: "老孙饭馆", seats: ["老孙"], draft: [], district: "鱼定村", innerRoom: "老孙饭馆" } } },
  });
});
afterEach(() => { act(() => root.unmount()); host.remove(); });
const click = (el) => act(() => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
const byText = (sel, text) => [...host.querySelectorAll(sel)].find((el) => el.textContent.includes(text));

describe("驻灶三栏接入", () => {
  it("天地栏（手机与桌面同一组件）选客 → 侠客栏「灶台」上菜，处理器拿到选中的客与菜", () => {
    const handlers = { handleKitchenServe: vi.fn(), handleKitchenDraft: vi.fn() };
    act(() => root.render(<>
      <KitchenLeftColumn handlers={handlers}><div>天地原面</div></KitchenLeftColumn>
      <KitchenRightColumn handlers={handlers}><div>侠客原面</div></KitchenRightColumn>
    </>));
    expect(host.textContent).not.toContain("天地原面");
    click(byText(".km-guest", "老孙"));
    const serve = byText("button", "上菜呈给老孙");
    expect(serve.disabled).toBe(false);
    click(serve);
    expect(handlers.handleKitchenServe).toHaveBeenCalledWith(expect.objectContaining({ guestName: "老孙", dish: expect.objectContaining({ name: "牦牛骨汤" }) }));
    click(byText(".km-switch-tab", "天地"));
    expect(host.textContent).toContain("天地原面");
  });

  it("未开灶时两栏原样不动", () => {
    gameStore.setState({ varTree: {} });
    act(() => root.render(<KitchenLeftColumn handlers={{}}><div>天地原面</div></KitchenLeftColumn>));
    expect(host.textContent).toBe("天地原面");
  });

  it("离开开灶的内室：灶台挂起、上菜按钮禁用并说明", () => {
    gameStore.setState({ innerRoomName: "河滩" });
    act(() => root.render(<KitchenRightColumn handlers={{ handleKitchenServe: vi.fn() }}><div /></KitchenRightColumn>));
    expect(host.textContent).toContain("人已离开开灶的鱼定村·老孙饭馆，回去才能上菜");
  });

  it("LeftPanel 的手机分支与桌面分支都经三栏接管槽交出驻灶处理器（QZ-1.1）", () => {
    const src = readFileSync("src/ui/panels/LeftPanel.jsx", "utf8");
    expect(src.match(/<TakeoverLeft ctx=\{\{ handlers: kitchenHandlers \}\}>/g)).toHaveLength(2);
    expect(src.indexOf("<TakeoverLeft")).toBeLessThan(src.indexOf("mobile-left-scroll\">"));
  });
});
