// @vitest-environment jsdom
// 切片 1·驻灶营业三块界面：顶条、食客、灶台（含苏唐通道）——喂一帧视图即可渲染；点选/点将/呈菜走回调。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { KitchenBar, KitchenGuests, KitchenStove } from "./KitchenParts.jsx";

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
const PREVIEW = { total: 66, tier: "上品", pay: 8, favor: 3, parts: { external: 50, internal: 40, difficulty: 45, synergy: 60, pot: 20 } };

let host, root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });
const click = (el) => act(() => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
const byText = (sel, text) => [...host.querySelectorAll(sel)].find((el) => el.textContent.includes(text));

describe("驻灶营业三块界面", () => {
  it("顶条：时辰窗、已接客与营收、潜能、熄火出灶", () => {
    const onExit = vi.fn();
    act(() => root.render(<KitchenBar view={VIEW} onExit={onExit} />));
    expect(host.textContent).toContain("辰正开灶 → 酉正收功（每客推进 2 时辰）");
    expect(host.textContent).toContain("今日已接 2 客 · 营收 13 两");
    expect(host.textContent).toContain("今日厨武潜能 9 / 15");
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

  it("灶台：未选食客/缺料/时辰未到都禁用呈菜并说明原因；条件齐了按选中菜与锅呈给食客", () => {
    const onServe = vi.fn();
    const render = (selection, view = VIEW) => act(() => root.render(<KitchenStove view={view} selection={selection} preview={PREVIEW} onServe={onServe} onPick={() => {}} onSnack={() => {}} />));
    render({ guest: null, dish: 0 });
    expect(host.textContent).toContain("先在天地栏点选一位食客");
    render({ guest: "余味", dish: 1 });
    expect(host.textContent).toContain("缺料：雪山雪鸡肉");
    render({ guest: "余味", dish: 0 }, { ...VIEW, open: false });
    expect(host.textContent).toContain("未到开灶时辰");
    render({ guest: "余味", dish: 0, cookwareId: "jiutieguo", flavorId: null });
    const btn = byText("button", "上菜呈给余味");
    expect(btn.disabled).toBe(false);
    expect(host.textContent).toContain("上品 · 收银 8 两 · 好感 +3");
    click(btn);
    expect(onServe).toHaveBeenCalledWith(expect.objectContaining({ guestName: "余味", cookwareId: "jiutieguo", dish: expect.objectContaining({ name: "牦牛骨汤" }) }));
  });

  it("苏唐副厨通道：可并行时出小吃；今日已出锁住；未入队显示空通道", () => {
    const onSnack = vi.fn();
    act(() => root.render(<KitchenStove view={VIEW} selection={{ guest: null, dish: 0 }} preview={null} onSnack={onSnack} onPick={() => {}} />));
    expect(host.textContent).toContain("今日「苏唐批」");
    expect(host.textContent).toContain("吃醋");
    click(byText("button", "让苏唐并行出一道「玫瑰酒酿」"));
    expect(onSnack).toHaveBeenCalledTimes(1);
    act(() => root.render(<KitchenStove view={{ ...VIEW, suTang: { ...VIEW.suTang, snackBlocked: "already_today", snackDoneToday: true } }} selection={{ guest: null, dish: 0 }} preview={null} onPick={() => {}} />));
    expect(byText("button", "让苏唐并行出一道").disabled).toBe(true);
    act(() => root.render(<KitchenStove view={{ ...VIEW, suTang: null }} selection={{ guest: null, dish: 0 }} preview={null} onPick={() => {}} />));
    expect(host.textContent).toContain("苏唐还没入队");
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
