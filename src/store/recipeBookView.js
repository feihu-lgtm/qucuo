// PR-4 菜谱簿视图（界面经这里读，不直连 domain/rules）：配方物品能否研读 / 是否已学会；
// 灶台「已学菜谱」列表（用料是否备齐、技法、锅能不能开这火）。只读不写。
import { LEARNABLE_RECIPES, learnedRecipesOf, recipeScrollOf } from "../domain/rules/economy/recipeBook.js";
import { availableMaterials, canUseTechnique } from "../domain/rules/economy/cooking.js";

// 背包里这件是不是可研读的配方：{ recipe, learned } 或 null。
export function recipeStudyOf(item, varTree) {
  const recipe = recipeScrollOf(item);
  if (!recipe) return null;
  return { recipe: recipe.name, learned: learnedRecipesOf(varTree).includes(recipe.name) };
}

// 灶台已学菜谱：按学会先后；每道列出用料缺几样、技法能否用这口锅开。
export function learnedRecipeCards({ varTree, inv, cookware, knownTechs = null }) {
  const learned = learnedRecipesOf(varTree);
  const have = new Map(availableMaterials(inv).map((m) => [m.name, m.count]));
  return learned.map((name) => {
    const r = LEARNABLE_RECIPES.find((x) => x.name === name);
    const missing = r.materials.filter((m) => !(have.get(m) > 0));
    return {
      name: r.name, technique: r.technique, materials: r.materials, tier: r.tier, missing,
      techKnown: !knownTechs || knownTechs.includes(r.technique),
      potOk: canUseTechnique(r.technique, cookware),
    };
  });
}

export { learnedRecipesOf };
