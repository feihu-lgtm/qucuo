// 菜谱簿（PR-4）：可学菜谱的学会状态与配方物品对照。学会记在 varTree.世界.菜谱.learned（菜名数组，按学会先后），
// 不动灶艺账（cookLedger）；学会之后 matchRecipe 才让这道菜在灶台上配得上。纯函数，零 AI。
import { LEARNABLE_RECIPES } from "../../data/cooking/learnableRecipes.js";

export { LEARNABLE_RECIPES };
const BY_SCROLL = new Map(LEARNABLE_RECIPES.map((r) => [r.scroll, r]));
const BY_NAME = new Map(LEARNABLE_RECIPES.map((r) => [r.name, r]));
const nameOf = (it) => (typeof it === "object" ? it?.name : it);

// 这件物品是不是配方：按名对照可学菜谱表（「狗不理包子配方」这类任务掉落物也认）；
// 带食谱标签但不在表里的（如传记里的秘制食谱）不算——研读不出具体菜。
export function recipeScrollOf(item) {
  return BY_SCROLL.get(nameOf(item)) || null;
}

export function learnedRecipesOf(varTree) {
  const list = varTree?.世界?.菜谱?.learned;
  return Array.isArray(list) ? list.filter((n) => BY_NAME.has(n)) : [];
}

export const hasLearnedRecipe = (varTree, name) => learnedRecipesOf(varTree).includes(name);

// 学会一道：已会则原样返回（幂等）。
export function withLearnedRecipe(varTree, name) {
  if (!BY_NAME.has(name) || hasLearnedRecipe(varTree, name)) return varTree;
  const world = varTree?.世界 || {};
  const book = world.菜谱 || {};
  return { ...(varTree || {}), 世界: { ...world, 菜谱: { ...book, learned: [...learnedRecipesOf(varTree), name] } } };
}
