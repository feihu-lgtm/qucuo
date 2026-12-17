// @vitest-environment jsdom
// 图鉴人物页：先选据点、再选屋子、再选人；选中的人摊开全部立绘与全部字段。
// 开始界面「加载游戏」：没存档也能进，里面有「从文件导入存档」。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, beforeEach, afterEach } from "vitest";
import CodexScreen from "./CodexScreen.jsx";
import { startMenuItems } from "../entry/startMenu.js";
import { ENTRY_COPY } from "../entry/copy.js";
import { KEY_CHARACTERS, isKeyCharacter } from "../../domain/data/npc/keyCharacters.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe("图鉴 · 每个地方的谁", () => {
  let host; let root;
  beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
  afterEach(() => { act(() => root.unmount()); host.remove(); document.body.innerHTML = ""; });
  const btn = (sel, text) => [...document.querySelectorAll(sel)].find((b) => b.textContent.includes(text));

  it("据点页签 → 屋子卡 → 人物卡 → 详情摊开字段与立绘", () => {
    act(() => root.render(<CodexScreen home initialTab="npc" onClose={() => {}} />));
    expect(document.querySelectorAll(".rdv-district").length).toBeGreaterThan(10);
    act(() => btn(".rdv-district", "鱼定村").click());
    const room = document.querySelector(".rdv-room");
    expect(room).toBeTruthy();
    act(() => room.click());
    const cards = document.querySelectorAll(".codex-npc-card");
    expect(cards.length).toBeGreaterThan(0);
    act(() => cards[0].click());
    const sheet = document.querySelector(".cps");
    expect(sheet.querySelector(".cps-name").textContent.length).toBeGreaterThan(0);
    expect(sheet.querySelectorAll(".cps-sec").length).toBeGreaterThan(0);
  });

  it("江湖行走里能挑同行伙伴，伙伴有多张立绘可切", () => {
    act(() => root.render(<CodexScreen home initialTab="npc" onClose={() => {}} />));
    act(() => btn(".rdv-district", "江湖行走").click());
    act(() => btn(".rdv-room", "同行伙伴").click());
    const names = [...document.querySelectorAll(".codex-npc-name")].map((n) => n.textContent.replace("★", ""));
    expect(names).toContain("雪豹");
    act(() => btn(".codex-npc-card", "雪豹").click());
    expect(btn(".codex-npc-card", "雪豹").querySelector(".key-star")).toBeTruthy();
    expect(document.querySelector(".cps-art-main img")).toBeTruthy();
  });
});

describe("图鉴 · 重要角色", () => {
  let host; let root;
  beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
  afterEach(() => { act(() => root.unmount()); host.remove(); document.body.innerHTML = ""; });

  it("图鉴默认打开最前面的「重要角色」页：十五位都在，分两组，详情写明「重要角色」，头像角上带星", () => {
    act(() => root.render(<CodexScreen home onClose={() => {}} />));
    expect(document.querySelector(".codex-tab[data-on='true']").textContent).toContain("重要角色");
    const names = [...document.querySelectorAll(".codex-key-name")].map((n) => n.textContent.replace("★", ""));
    for (const n of KEY_CHARACTERS) expect(names).toContain(n);
    expect([...document.querySelectorAll(".codex-key-group .codex-place-title")].map((t) => t.textContent)).toEqual(
      expect.arrayContaining([expect.stringContaining("立绘较全"), expect.stringContaining("待补立绘")]),
    );
    expect(document.querySelector(".cps .key-badge").textContent).toContain("重要角色");
    expect(document.querySelectorAll(".codex-key-card .npc-ava-key").length).toBe(KEY_CHARACTERS.length);
  });

  it("化形同伴的兽名与人名都标星", () => {
    expect(isKeyCharacter("白栖雪")).toBe(true);
    expect(isKeyCharacter("雪豹")).toBe(true);
    expect(isKeyCharacter("珍珠")).toBe(true);
    expect(isKeyCharacter("花嫂")).toBe(false);
  });
});

describe("开始界面 · 加载游戏", () => {
  it("没存档也能点进去（里面可导入），副题写明可从文件导入", () => {
    const items = startMenuItems({ t: ENTRY_COPY.zh, hasAutoSave: false, slotCount: 0, on: {} });
    const load = items.find((i) => i.key === "load");
    expect(load.always).toBe(true);
    expect(load.sub).toContain("导入");
    expect(ENTRY_COPY.zh.importSave).toBe("从文件导入存档");
    expect(ENTRY_COPY.en.importSave).toBeTruthy();
  });
});
