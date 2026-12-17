// @vitest-environment jsdom
// 队友装备三槽（挂在「详」菜单里，CompanionGearSection）：装配列表与参数、卸下与全部卸下、留守异地与交手中置灰、主角已穿不进候选、样式红线；
// 队伍栏不再就地出「装备」按钮
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// jsdom 下 import.meta.url 不是文件路径，文案文件按仓库相对路径读（同马厩面板测试口径）
vi.mock("../../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});

const { default: TeamModule } = await import("./TeamModule.jsx");
const { bagCandidates, gearStatText } = await import("./CompanionGearPanel.jsx");
const { default: CompanionGearSection } = await import("./CompanionGearSection.jsx");
let host, root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });
const click = (el) => act(() => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
const btns = (text, scope = host) => [...scope.querySelectorAll("button")].filter((b) => b.textContent === text);

const inv = [
  { id: "w1", name: "青锋剑", category: "weapon", quality: "蓝", atk: 30 },
  { id: "w9", name: "主角佩刀", category: "weapon", atk: 50, equipped: true },
  { id: "a1", name: "牛皮软甲", category: "armor", def: 12 },
];
const cs = (extra = {}) => ({
  asuka: { unlocked: true, active: true, data: { name: "明日香", equipment: { weapon: null, armor: { id: "a0", name: "旧布甲", category: "armor", def: 4 }, accessory: null } }, ...extra },
});
const equipmentOf = (state) => state.asuka?.data?.equipment || {};
const render = (props) => act(() => root.render(<CompanionGearSection companionKey="asuka" name="明日香" companionState={cs()} equipment={equipmentOf(props?.companionState || cs())} inv={inv} room={{ name: "鱼定村" }} onEquip={vi.fn()} {...props} />));

describe("队友装备面板", () => {
  it("详情菜单里直接出三槽；没有回调时不出；队伍栏不再有「装备」按钮", () => {
    render({});
    const panel = host.querySelector("[data-part='companion-gear']");
    expect([...panel.querySelectorAll(".cg-slot")].map((x) => x.getAttribute("data-slot"))).toEqual(["weapon", "armor", "accessory"]);
    expect(panel.textContent).toContain("旧布甲");
    render({ onEquip: undefined });
    expect(host.querySelector("[data-part='companion-gear']")).toBeNull();
    act(() => root.render(<TeamModule companionState={cs()} varTree={{}} room={{ name: "鱼定村" }} onStationCompanion={vi.fn()} />));
    expect(btns("装备")).toHaveLength(0);
    expect(btns("详情")).toHaveLength(1);
  });

  it("装配：列出包里该槽可用的件（主角正穿着的不列），点选回调带 key/action/itemId", () => {
    const onEquip = vi.fn();
    render({ onEquip });
    const weaponSlot = host.querySelector(".cg-slot[data-slot='weapon']");
    click(btns("装配", weaponSlot)[0]);
    const pick = weaponSlot.querySelector(".cg-pick");
    expect(pick.textContent).toContain("青锋剑");
    expect(pick.textContent).not.toContain("主角佩刀");
    click(pick.querySelector(".cg-pick-item"));
    expect(onEquip).toHaveBeenLastCalledWith({ key: "asuka", action: "equip", itemId: "w1" });
  });

  it("卸下与全部卸下带对应参数", () => {
    const onEquip = vi.fn();
    render({ onEquip });
    const armorSlot = host.querySelector(".cg-slot[data-slot='armor']");
    click(btns("卸下", armorSlot)[0]);
    expect(onEquip).toHaveBeenLastCalledWith({ key: "asuka", action: "unequip", slot: "armor" });
    click(btns("全部卸下")[0]);
    expect(onEquip).toHaveBeenLastCalledWith({ key: "asuka", action: "unequipAll" });
  });

  it("留守在外地：写明原因、按钮全部置灰", () => {
    render({ companionState: cs({ active: false, stationed: { district: "锦官城", roomName: "醉仙楼" } }) });
    const panel = host.querySelector("[data-part='companion-gear']");
    expect(panel.textContent).toContain("留守在醉仙楼，接回来才能换装");
    expect([...panel.querySelectorAll("button")].every((b) => b.disabled)).toBe(true);
  });

  it("交手中：写明原因、按钮全部置灰", () => {
    render({ dueling: true });
    const panel = host.querySelector("[data-part='companion-gear']");
    expect(panel.textContent).toContain("交手中换不了行头");
    expect([...panel.querySelectorAll("button")].every((b) => b.disabled)).toBe(true);
  });

  it("队伍竖卡：每位都有出战/换下与详情；出战的那位标「出战中」、没有留守按钮，另一位有", () => {
    const two = { ...cs(), snowLeopard: { unlocked: true, active: false, data: { name: "雪豹" } } };
    act(() => root.render(<TeamModule companionState={two} varTree={{}} room={{ name: "鱼定村" }} onStationCompanion={vi.fn()} />));
    const rows = [...host.querySelectorAll(".team-row")];
    expect(rows).toHaveLength(2);
    for (const r of rows) {
      expect(r.querySelector(".team-portrait-card .team-card-label")).not.toBeNull();
      expect(r.querySelector(".team-row-ctrl .team-detail-btn").textContent).toBe("详情");
      expect(["出战", "换下"]).toContain(r.querySelector(".team-row-ctrl .team-btn").textContent);
    }
    const on = rows.find((r) => r.dataset.on === "true");
    const off = rows.find((r) => r.dataset.on === "false");
    expect(on.querySelector(".team-status").textContent).toBe("出战中");
    expect(on.querySelector(".team-station-btn")).toBeNull();
    expect(off.querySelector(".team-station-btn").textContent).toBe("留守");
    expect(off.querySelector(".team-status").textContent).toBe("随行");
  });

  it("点「留守」只记下要给谁挑留守处（菜单由全局浮层弹出，不在侧栏里弹），不直接改动留守", async () => {
    const { sessionUiStore } = await import("../../../store/sessionUiStore.js");
    sessionUiStore.setState({ stationPickerFor: null });
    const two = { ...cs(), snowLeopard: { unlocked: true, active: false, data: { name: "雪豹" } } };
    const onStation = vi.fn();
    act(() => root.render(<TeamModule companionState={two} varTree={{}} room={{ name: "鱼定村" }} onStationCompanion={onStation} />));
    const off = [...host.querySelectorAll(".team-row")].find((r) => r.dataset.on === "false");
    act(() => off.querySelector(".team-station-btn").click());
    expect(sessionUiStore.getState().stationPickerFor).toMatchObject({ key: "snowLeopard" });
    expect(host.querySelector(".rdv-panel")).toBeNull();
    expect(onStation).not.toHaveBeenCalled();
    sessionUiStore.setState({ stationPickerFor: null });
  });

  it("纯函数：候选只要带 id 的同类未穿戴件；主属性文案", () => {
    expect(bagCandidates(inv, "weapon").map((i) => i.id)).toEqual(["w1"]);
    expect(gearStatText(inv[0])).toBe("攻 +30");
    expect(gearStatText({ category: "accessory", sixDim: { 身法: 2 } })).toBe("身法+2");
  });

  it("样式红线：新组件零内联样式、零 emoji；样式文件零硬编码颜色、圆角只用 0/2px", () => {
    const src = readFileSync("src/ui/panels/right/CompanionGearPanel.jsx", "utf8");
    expect(src).not.toMatch(/style=\{\{/);
    expect(src).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    const css = readFileSync("src/ui/panels/right/companionGear.css", "utf8");
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/);
    for (const m of css.matchAll(/border-radius:\s*([^;]+);/g)) expect(["0", "2px"]).toContain(m[1].trim());
  });
});
