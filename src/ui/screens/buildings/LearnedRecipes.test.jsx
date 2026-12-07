// @vitest-environment jsdom
// PR-4：灶台「已学菜谱」与包袱「研读」——学会的菜谱列出用料齐不齐、照方配料回调；物品菜单把「服食」换成「研读」。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LearnedRecipes from "./LearnedRecipes.jsx";
import ItemActionMenu from "../../components/ItemActionMenu.jsx";
import { learnedRecipeCards, recipeStudyOf } from "../../../store/recipeBookView.js";
import { COOKWARE_BY_ID, DEFAULT_COOKWARE_ID } from "../../../domain/rules/economy/cooking.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
vi.mock("../../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});

let host, root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });
const click = (el) => act(() => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));

describe("已学菜谱", () => {
  const varTree = { 世界: { 菜谱: { learned: ["醪糟红糖羹", "狗不理包子"] } } };
  const inv = [{ name: "鱼定村醪糟", tags: ["食材"] }, { name: "内江红糖", tags: ["调味品"] }, { name: "鸡蛋", tags: ["食材"] }];
  it("用料齐、技法会、锅能开 → 可照方配料；缺料 / 锅开不了写明", () => {
    const cards = learnedRecipeCards({ varTree, inv, cookware: COOKWARE_BY_ID[DEFAULT_COOKWARE_ID], knownTechs: ["炖", "蒸"] });
    expect(cards.map((c) => [c.name, c.missing.length, c.potOk])).toEqual([["醪糟红糖羹", 0, true], ["狗不理包子", 3, false]]);
    const onApply = vi.fn();
    act(() => root.render(<LearnedRecipes cards={cards} onApply={onApply} />));
    expect(host.textContent).toContain("已学菜谱（2）");
    expect(host.textContent).toContain("缺藏香猪五花、鱼定村青稞、天都镇酱油");
    click(host.querySelector(".lr-apply"));
    expect(onApply).toHaveBeenCalledWith(expect.objectContaining({ name: "醪糟红糖羹", technique: "炖" }));
  });
  it("一道没学：提示去包袱研读", () => {
    act(() => root.render(<LearnedRecipes cards={[]} />));
    expect(host.textContent).toContain("在包袱里点「研读」就能学会");
  });
});

describe("物品菜单的研读", () => {
  it("配方物品：「服食」位换成「研读」，点了走使用处理器；已学会显示「已学会」", () => {
    const item = { name: "麻婆豆腐配方", category: "misc", quality: "绿", tags: ["食谱"] };
    const onConsume = vi.fn();
    const study = recipeStudyOf(item, {});
    expect(study).toEqual({ recipe: "麻婆豆腐", learned: false });
    act(() => root.render(<ItemActionMenu item={item} study={study} onClose={() => {}} onConsume={onConsume} onInspect={() => {}} />));
    const btn = [...document.querySelectorAll(".mobile-action-choice")].find((el) => el.textContent.includes("研读"));
    expect(btn).toBeTruthy();
    expect(document.body.textContent).not.toContain("服食");
    click(btn);
    expect(onConsume).toHaveBeenCalledWith(item);
    expect(recipeStudyOf(item, { 世界: { 菜谱: { learned: ["麻婆豆腐"] } } }).learned).toBe(true);
  });
});

describe("样式红线", () => {
  it("新组件零内联 style、零 emoji、圆角 0/2px、无裸色值", () => {
    for (const f of ["LearnedRecipes.jsx", "learnedRecipes.css"]) {
      const text = readFileSync(`src/ui/screens/buildings/${f}`, "utf8");
      expect(text).not.toMatch(/style=\{\{/);
      expect(text).not.toMatch(/\p{Extended_Pictographic}/u);
      for (const m of text.matchAll(/border-radius:\s*([^;]+);/g)) expect(["0", "2px"]).toContain(m[1].trim());
      expect(text).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    }
  });
});
