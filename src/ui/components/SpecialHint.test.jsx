// @vitest-environment jsdom
// 七维悬停卡：七项文案齐全、鼠标悬停与触屏点按开合、药力行文白、卡片挂进夜色子树。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, beforeEach, afterEach } from "vitest";
import SpecialHint from "./SpecialHint.jsx";
import StatAllocator from "../screens/StatAllocator.jsx";
import AttributesModule from "../panels/right/AttributesModule.jsx";
import { SPECIAL_HINTS, buffNote, cnNumber } from "../format/specialHints.js";
import { SPECIAL_KEYS } from "../../domain/data/character/specialKeys.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const pointer = (el, type, pointerType) => {
  const Ctor = window.PointerEvent || window.MouseEvent;
  const e = new Ctor(type, { bubbles: true, cancelable: true });
  Object.defineProperty(e, "pointerType", { value: pointerType });
  act(() => { el.dispatchEvent(e); });
};
// React 以 pointerover/pointerout 合成 onPointerEnter/Leave。
const enter = (el, t = "mouse") => pointer(el, "pointerover", t);
const leave = (el, t = "mouse") => { pointer(el, "pointerout", t); };
const card = () => document.querySelector(".special-hint-card");

describe("七维说明文案", () => {
  it("七项都有标题、一句释义和至少两条作用", () => {
    for (const k of SPECIAL_KEYS) {
      const h = SPECIAL_HINTS[k];
      expect(h, k).toBeTruthy();
      expect(h.title.length).toBeGreaterThan(0);
      expect(h.gist.length).toBeGreaterThan(0);
      expect(h.effects.length).toBeGreaterThanOrEqual(2);
    }
    expect(Object.keys(SPECIAL_HINTS).sort()).toEqual([...SPECIAL_KEYS].sort());
  });

  it("药力行写成文白中文数字", () => {
    expect(cnNumber(3)).toBe("三");
    expect(cnNumber(10)).toBe("十");
    expect(cnNumber(12)).toBe("十二");
    expect(cnNumber(25)).toBe("二十五");
    expect(buffNote(3, 5)).toBe("本元三，药力加二");
    expect(buffNote(6, 5)).toBe("本元六，药力减一");
    expect(buffNote(4, 4)).toBeNull();
    expect(buffNote(4, undefined)).toBeNull();
  });
});

describe("SpecialHint 开合", () => {
  let host; let root;
  beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
  afterEach(() => { act(() => root.unmount()); host.remove(); });

  it("鼠标悬停开、移开收，卡片列出该项作用", () => {
    act(() => root.render(<SpecialHint stat="根骨">根骨</SpecialHint>));
    const t = host.querySelector(".special-hint-trigger");
    expect(card()).toBeNull();
    enter(t);
    expect(card()).not.toBeNull();
    expect(card().textContent).toContain("筋骨根基");
    expect(card().textContent).toContain("临阵防御随根骨消长");
    expect(t.getAttribute("aria-describedby")).toBe(card().id);
    leave(t);
    expect(card()).toBeNull();
  });

  it("触屏点按开、再点收，点别处也收", () => {
    act(() => root.render(<SpecialHint stat="气运">气运</SpecialHint>));
    const t = host.querySelector(".special-hint-trigger");
    pointer(t, "pointerdown", "touch");
    act(() => { t.click(); });
    expect(card()?.textContent).toContain("切磋得胜");
    pointer(t, "pointerdown", "touch");
    act(() => { t.click(); });
    expect(card()).toBeNull();
    pointer(t, "pointerdown", "touch");
    act(() => { t.click(); });
    expect(card()).not.toBeNull();
    pointer(document.body, "pointerdown", "touch");
    expect(card()).toBeNull();
  });

  it("鼠标点击不会把悬停打开的卡关掉", () => {
    act(() => root.render(<SpecialHint stat="身法">身法</SpecialHint>));
    const t = host.querySelector(".special-hint-trigger");
    enter(t);
    pointer(t, "pointerdown", "mouse");
    act(() => { t.click(); });
    expect(card()).not.toBeNull();
  });

  it("Esc 收起", () => {
    act(() => root.render(<SpecialHint stat="智谋">智谋</SpecialHint>));
    const t = host.querySelector(".special-hint-trigger");
    enter(t);
    act(() => { document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); });
    expect(card()).toBeNull();
  });

  it("有药力时卡底多一行本元与药力", () => {
    act(() => root.render(<SpecialHint stat="魅力" base={4} effective={6}>魅力</SpecialHint>));
    enter(host.querySelector(".special-hint-trigger"));
    expect(card().querySelector(".special-hint-buff").textContent).toBe("本元四，药力加二");
  });

  it("卡片挂进最近的夜色子树，保住夜色色值", () => {
    act(() => root.render(<div data-theme="night" className="night-root"><SpecialHint stat="悟性">悟性</SpecialHint></div>));
    enter(host.querySelector(".special-hint-trigger"));
    expect(card().parentElement.classList.contains("night-root")).toBe(true);
  });

  it("创角七维分配页与右栏七维格都挂上悬停", () => {
    const special = Object.fromEntries(SPECIAL_KEYS.map((k) => [k, 3]));
    act(() => root.render(<StatAllocator special={special} remaining={0} onAdjust={() => {}} onRandomize={() => {}} onContinue={() => {}} />));
    expect(host.querySelectorAll(".character-create-stat-label.special-hint-trigger")).toHaveLength(SPECIAL_KEYS.length);
    act(() => root.render(
      <AttributesModule char={{ special, neigong: 0, waigong: 0 }} trainNeigong={() => {}} trainWaigong={() => {}} trainCost={() => 4} pot={0}
        effectiveSpecialNow={{ ...special, 体魄: 5 }} activeBuffs={[]} />,
    ));
    const items = host.querySelectorAll(".attr-special-item.special-hint-trigger");
    expect(items).toHaveLength(SPECIAL_KEYS.length);
    expect(host.querySelector(".attr-special-item[title]")).toBeNull();
    const body = [...items].find((el) => el.textContent.includes("体魄"));
    enter(body);
    expect(card().querySelector(".special-hint-buff").textContent).toBe("本元三，药力加二");
  });
});
