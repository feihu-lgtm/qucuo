// @vitest-environment jsdom
// 市井恶行（见义勇为）抉择条：底部行动抉择同款的一行，按钮与回调、位置在底部抉择区（不在正文上方）
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const crimeKey = { current: null };
vi.mock("../../store/crimeView.js", () => ({
  CRIME_CHOICES: { BRAVE: "brave", STANDBY: "standby", ABET: "abet" },
  selectCrimeChoiceKey: () => crimeKey.current,
  selectAftermathKey: () => "",
}));
const { default: StreetCrimeCard } = await import("./StreetCrimeCard.jsx");

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host, root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); crimeKey.current = null; });

describe("市井恶行抉择行", () => {
  it("没有现场时不占位", () => {
    act(() => root.render(<StreetCrimeCard onChoose={vi.fn()} />));
    expect(host.innerHTML).toBe("");
  });

  it("渲染成底部行动抉择同款的一行：左侧标签、右侧按钮；点按钮回调对应抉择", () => {
    crimeKey.current = JSON.stringify({ label: "调戏良家", perp: "泼皮刘三", victim: "卖花女", canAbet: false });
    const onChoose = vi.fn();
    act(() => root.render(<StreetCrimeCard onChoose={onChoose} />));
    const bar = host.querySelector("[data-part='street-crime-bar']");
    expect(bar.classList.contains("footer-action-bar")).toBe(true);
    expect(bar.querySelector(".footer-choice-tag").textContent).toBe("市井恶行·调戏良家");
    const buttons = [...bar.querySelectorAll("button.quest-choice-btn")];
    expect(buttons.map((b) => b.textContent)).toEqual(["见义勇为", "袖手旁观"]); // 不给助纣为虐时不出第三个
    act(() => buttons[0].dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(onChoose).toHaveBeenLastCalledWith("brave");
  });

  it("可助纣为虐时出第三个按钮", () => {
    crimeKey.current = JSON.stringify({ label: "当街抢钱", perp: "地痞", victim: "货郎", canAbet: true });
    act(() => root.render(<StreetCrimeCard onChoose={vi.fn()} />));
    expect([...host.querySelectorAll("button")].map((b) => b.textContent)).toEqual(["见义勇为", "袖手旁观", "助纣为虐"]);
  });
});

describe("挂载位置与样式红线", () => {
  it("不再挂在正文上方；挂在底部抉择区，位于行动抉择条之后、拾物条与输入框之前", () => {
    expect(readFileSync("src/ui/panels/CenterPanel.jsx", "utf8")).not.toContain("StreetCrimeCard");
    const footer = readFileSync("src/ui/panels/center/CenterFooterBar.jsx", "utf8");
    const at = (needle) => footer.indexOf(needle);
    expect(at("<StreetCrimeCard")).toBeGreaterThan(at("footer-choice-tag"));
    expect(at("<StreetCrimeCard")).toBeLessThan(at("<GroundItemStrip"));
    expect(at("<StreetCrimeCard")).toBeLessThan(at("footer-input-bar"));
  });

  it("组件零内联样式", () => {
    expect(readFileSync("src/ui/components/StreetCrimeCard.jsx", "utf8")).not.toMatch(/style=\{\{/);
  });
});
