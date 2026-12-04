// @vitest-environment jsdom
// 选人 54 侠客：网格只列 54 人（旧八张默认图下架）、正方形、点雪满弓性别与体貌同步、放大看大图。
import React, { act } from "react";
import { readFileSync } from "node:fs";
import { createRoot } from "react-dom/client";
import { describe, expect, it, beforeEach, afterEach } from "vitest";
import CharacterCreate from "./CharacterCreate.jsx";
import { HERO54_PORTRAIT_PRESETS, PLAYER_PORTRAIT_PRESETS } from "../../domain/rules/character/bodyPresets.js";
import { buildHero54BodyProfile } from "../../domain/rules/character/hero54Profile.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe("创角选人·54 侠客", () => {
  let host; let root; let confirmed;
  beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); confirmed = []; });
  afterEach(() => { act(() => root.unmount()); host.remove(); document.body.innerHTML = ""; });
  const btn = (text) => [...document.querySelectorAll("button")].find((b) => b.textContent.includes(text));
  const gridBtn = (name) => [...host.querySelectorAll(".character-create-portrait-btn")].find((b) => b.querySelector("img").alt === name);
  const bodyLine = (label) => [...host.querySelectorAll(".character-create-body-line")].find((l) => l.firstChild.textContent === label)?.lastChild.textContent;

  const enterAppearance = () => {
    act(() => root.render(<CharacterCreate onConfirm={(v) => confirmed.push(v)} />));
    const input = host.querySelector("input.character-create-input");
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, "测试侠");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() => btn("下一步：选立绘与体貌").click());
  };

  it("网格只有 54 位侠客，旧八张默认图不在；默认选中立春·折柳剑", () => {
    enterAppearance();
    const names = [...host.querySelectorAll(".character-create-portrait-btn img")].map((img) => img.alt);
    expect(names).toEqual(HERO54_PORTRAIT_PRESETS.map((p) => p.name));
    for (const old of PLAYER_PORTRAIT_PRESETS) expect(names).not.toContain(old.name);
    expect(gridBtn("立春·折柳剑").getAttribute("aria-pressed")).toBe("true");
    act(() => btn("预设库拼凑").click());
    expect(host.textContent).toContain("或整套套用　6 套江湖模板");
    const libNames = [...host.querySelectorAll(".character-create-preset-name")].map((n) => n.textContent);
    expect(libNames).toHaveLength(6);
    for (const old of PLAYER_PORTRAIT_PRESETS) expect(libNames).not.toContain(old.name);
  });

  it("点雪满弓：性别切「女」，体貌整份换成雪满弓的女侠字段", () => {
    enterAppearance();
    const xue = HERO54_PORTRAIT_PRESETS.find((p) => p.id === "h54_43");
    act(() => gridBtn(xue.name).click());
    const body = buildHero54BodyProfile("h54_43");
    expect(bodyLine("身量")).toBe(body.height);
    expect(bodyLine("惯常穿着")).toBe(body.clothing);
    expect(host.textContent).not.toMatch(/胡茬|短须|阳具|蛋蛋/);
    act(() => btn("下一步：分配七维").click());
    act(() => btn("随机").click());
    act(() => btn("选好了").click());
    act(() => host.querySelector(".starter-skill-card-list > button").click());
    act(() => btn("踏入曲措乡").click());
    expect(confirmed[0].gender).toBe("女");
    expect(confirmed[0].bodyProfile.intimate).toBe(body.intimate);
  });

  it("放大按钮与再点已选卡都弹出大图灯箱，灯箱里可「选定此人」", () => {
    enterAppearance();
    const zoom = host.querySelector('[aria-label="放大查看雪满弓"]');
    act(() => zoom.click());
    expect(document.querySelector(".image-lightbox-img").getAttribute("alt")).toBe("雪满弓");
    expect(document.querySelector(".image-lightbox-count").textContent).toBe(`43 / 54`);
    act(() => document.querySelector('[aria-label="下一张"]').click());
    expect(document.querySelector(".image-lightbox-count").textContent).toBe(`44 / 54`);
    act(() => btn("选定此人").click());
    expect(document.querySelector(".image-lightbox-img")).toBeNull();
    const picked = HERO54_PORTRAIT_PRESETS[43];
    expect(gridBtn(picked.name).getAttribute("aria-pressed")).toBe("true");
    act(() => gridBtn(picked.name).click());
    expect(document.querySelector(".image-lightbox-img").getAttribute("alt")).toBe(picked.name);
    act(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft" })));
    expect(document.querySelector(".image-lightbox-count").textContent).toBe(`43 / 54`);
  });

  it("右侧详情头有可放大的当前侠客小图，alt 带「预览」不撞网格主图", () => {
    enterAppearance();
    const preview = host.querySelector(".character-create-selected-preview img");
    expect(preview.alt).toBe("立春·折柳剑预览");
    act(() => host.querySelector(".character-create-selected-preview").click());
    expect(document.querySelector(".image-lightbox-img").getAttribute("alt")).toBe("立春·折柳剑");
  });

  it("立绘卡是 1:1 正方形", () => {
    const css = readFileSync("src/ui/screens/screens.css", "utf8");
    const rule = css.slice(css.indexOf(".character-create-portrait-btn {"), css.indexOf("}", css.indexOf(".character-create-portrait-btn {")));
    expect(rule).toContain("aspect-ratio: 1 / 1");
    expect(rule).not.toContain("2 / 3");
  });
});
