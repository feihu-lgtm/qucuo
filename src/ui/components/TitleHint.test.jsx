// @vitest-environment jsdom
// 「天都·曲措」标题卡：藏文码位顺序、悬停开合、开屏中文模式才挂、左上角挂上；背包分栏件数拆开排。
import React, { act } from "react";
import { readFileSync } from "node:fs";
import { createRoot } from "react-dom/client";
import { describe, expect, it, beforeEach, afterEach } from "vitest";
import TitleHint, { TIBETAN_CHU, TIBETAN_MTSHO } from "./TitleHint.jsx";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const pointer = (el, type, pointerType = "mouse") => {
  const Ctor = window.PointerEvent || window.MouseEvent;
  const e = new Ctor(type, { bubbles: true, cancelable: true });
  Object.defineProperty(e, "pointerType", { value: pointerType });
  act(() => { el.dispatchEvent(e); });
};
const card = () => document.querySelector(".title-hint-card");

describe("标题卡藏文", () => {
  it("字母在前、元音符在后：ཆ+ུ，མ+ཚ+ོ", () => {
    expect([...TIBETAN_CHU].map((c) => c.codePointAt(0))).toEqual([0x0f46, 0x0f74]);
    expect([...TIBETAN_MTSHO].map((c) => c.codePointAt(0))).toEqual([0x0f58, 0x0f5a, 0x0f7c]);
  });

  it("藏文走专用字体，子集字体与许可都在仓库里", () => {
    const css = readFileSync("src/ui/components/titleHint.css", "utf8");
    expect(css).toContain("/fonts/noto-serif-tibetan-qucuo.woff2");
    expect(readFileSync("public/fonts/noto-serif-tibetan-qucuo.woff2").length).toBeGreaterThan(1000);
    expect(readFileSync("public/fonts/OFL-noto-serif-tibetan.txt", "utf8")).toContain("SIL Open Font License");
  });
});

describe("TitleHint", () => {
  let host; let root;
  beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
  afterEach(() => { act(() => root.unmount()); host.remove(); });

  it("悬停开卡，写明天都、曲、措；移开收起", () => {
    act(() => root.render(<TitleHint className="topbar-title">天都·曲措</TitleHint>));
    const t = host.querySelector(".topbar-title");
    pointer(t, "pointerover");
    const c = card();
    expect(c).not.toBeNull();
    expect(c.textContent).toContain("雪域天都");
    expect(c.textContent).toContain("康定");
    const bo = [...c.querySelectorAll("[lang=bo]")].map((el) => el.textContent);
    expect(bo).toEqual([TIBETAN_CHU, TIBETAN_MTSHO]);
    expect(c.textContent).toContain("便是江湖");
    pointer(t, "pointerout");
    expect(card()).toBeNull();
  });

  it("顶栏左上角与开屏标题都挂上标题卡，开屏英文模式不挂", () => {
    const top = readFileSync("src/ui/panels/TopBar.jsx", "utf8");
    expect(top).toContain('<TitleHint className="topbar-title">天都·曲措</TitleHint>');
    const start = readFileSync("src/ui/screens/StartScreen.jsx", "utf8");
    expect(start).toMatch(/lang === "zh" \? <TitleHint className="start-screen-title-hint">\{titleImage\}<\/TitleHint> : titleImage/);
    expect(start).toContain("<TitleBlock t={t} lang={lang} />");
  });
});
