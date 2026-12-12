// @vitest-environment jsdom
// 起灶外壳借用的驻灶小件：顶条、野炊顶条、食客——喂一帧视图即可渲染；点选/点将/出灶走回调。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CampBar, KitchenBar, KitchenGuests } from "./KitchenParts.jsx";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const VIEW = {
  active: true, venueId: "溪边小屋", open: true,
  clock: { tick: 11, label: "巳正", openLabel: "辰正", closeLabel: "酉正" },
  guests: [
    { name: "余味", wish: "酸辣，配米酒", favor: 40, drafted: false, brief: "峨眉食评人" },
    { name: "拉姆", wish: "微甜，下酒小点", favor: null, drafted: true, brief: "" },
  ],
  seatCap: 3, draft: ["拉姆"], draftCap: 3, servedToday: 2, earningsToday: 13, totalServed: 9, potToday: 9, potCap: 15,
  menu: [
    { name: "牦牛骨汤", materials: ["牦牛腱子肉", "贡措海盐"], techniqueId: "炖", missing: [] },
    { name: "松茸炖雪鸡", materials: ["雪山雪鸡肉"], techniqueId: "炖", missing: ["雪山雪鸡肉"] },
  ],
  cookware: [{ id: "jiutieguo", name: "溪边旧铁锅", quality: "白", traits: [] }],
  techniques: [{ id: "炖" }], flavors: [{ id: "suanla", name: "酸辣", requires: ["黑风寨苞谷醋"], ready: false }],
  pouch: { used: 3, capacity: 40, spoiling: 1, cells: [{ key: "a", name: "贡措冰鱼", count: 2, quality: "蓝", zone: "鱼", star: false, fresh: "新鲜", daysLeft: 1, spoiling: true }] },
  suTang: { available: true, snackBlocked: null, nextSnack: { name: "玫瑰酒酿", pairsRiceWine: true, desc: "甜酒酿里点了玫瑰花酱" }, snackDoneToday: false, mood: "吃醋", favor: 63, fullService: true, brewing: 12 },
};

let host, root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });
const click = (el) => act(() => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
const byText = (sel, text) => [...host.querySelectorAll(sel)].find((el) => el.textContent.includes(text));

describe("驻灶营业三块界面", () => {
  it("顶条：时辰窗、已接客与营收、熄火出灶（厨武潜能已随 PR D4 退场）", () => {
    const onExit = vi.fn();
    act(() => root.render(<KitchenBar view={VIEW} onExit={onExit} />));
    expect(host.textContent).toContain("辰正开灶 → 酉正收功（每客推进 2 时辰）");
    expect(host.textContent).toContain("今日已接 2 客 · 营收 13 两");
    expect(host.textContent).not.toContain("潜能");
    click(byText("button", "熄火出灶"));
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it("食客：⟦心愿⟧ 提示、点选、点将明日（撤回与追加，封顶 3）", () => {
    const onSelect = vi.fn();
    const onDraft = vi.fn();
    act(() => root.render(<KitchenGuests view={VIEW} selected="余味" onSelect={onSelect} onDraft={onDraft} />));
    expect(host.textContent).toContain("⟦心愿: 酸辣，配米酒⟧");
    expect(host.querySelector('.km-guest[data-on="true"]').textContent).toContain("余味");
    click(byText(".km-guest", "拉姆"));
    expect(onSelect).toHaveBeenCalledWith("拉姆");
    click(byText(".km-guest", "余味").querySelector(".km-link"));
    expect(onDraft).toHaveBeenLastCalledWith(["拉姆", "余味"]);
    click(byText(".km-guest", "拉姆").querySelector(".km-link"));
    expect(onDraft).toHaveBeenLastCalledWith([]);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it("野炊顶条：地点、架的锅、火边来客、离火提示，收灶走回调", () => {
    const onExtinguish = vi.fn();
    const camp = { place: "大草甸", potName: "竹编蒸笼（三层）", guests: ["过路人"], guestCap: 1, away: true };
    act(() => root.render(<CampBar camp={camp} onExtinguish={onExtinguish} />));
    expect(host.textContent).toContain("野炊");
    expect(host.textContent).toContain("大草甸");
    expect(host.textContent).toContain("架着竹编蒸笼（三层）");
    expect(host.textContent).toContain("火边 1 / 1 位来客");
    expect(host.textContent).toContain("人已离开篝火");
    click(byText("button", "收灶"));
    expect(onExtinguish).toHaveBeenCalledTimes(1);
  });
});

describe("驻灶营业样式红线", () => {
  const files = ["KitchenParts.jsx", "KitchenColumns.jsx", "kitchenMode.css"].map((f) => readFileSync(`src/ui/panels/kitchen/${f}`, "utf8"));
  it("零内联 style、零 emoji、零渐变阴影、圆角只 0/2px、无裸色值", () => {
    for (const text of files) {
      expect(text).not.toMatch(/style=\{\{/);
      expect(text).not.toMatch(/\p{Extended_Pictographic}/u);
      expect(text).not.toMatch(/gradient|box-shadow|text-shadow|drop-shadow/);
      for (const m of text.matchAll(/border-radius:\s*([^;]+);/g)) expect(["0", "2px"]).toContain(m[1].trim());
      expect(text).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    }
  });
});
