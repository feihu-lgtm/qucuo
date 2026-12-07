// COOK-7A 酒窖最小视图（只读，纯函数）——UI 跟进项：HomesteadPanel 改接此视图。
import { gameStore } from "./gameStore.js";
import { cellarOf, recipeOf, atCellar, hasDistiller, CELLAR_RECIPES, DISTILLER_ITEM } from "../domain/rules/kitchen/cellarBrewing.js";
import { dayOfTime } from "../domain/rules/economy/pouch.js";

export function cellarTanksView() {
  const s = gameStore.getState();
  const day = dayOfTime(s.time);
  return cellarOf(s.varTree).tanks.map((tk) => {
    const r = recipeOf(tk.recipeId) || {};
    const overdue = day - tk.dueDay;
    return {
      id: tk.id, recipeId: tk.recipeId, result: r.result || tk.recipeId,
      state: tk.state, downDay: tk.downDay, dueDay: tk.dueDay,
      ready: overdue >= 0 && tk.state !== "spoiled",
      daysLeft: Math.max(0, -overdue), spoiled: tk.state === "spoiled",
      overdueDays: Math.max(0, overdue),
    };
  });
}
export function cellarStatusView() {
  const s = gameStore.getState();
  return {
    atCellar: atCellar(s),
    hasDistiller: hasDistiller(s),
    distillerName: DISTILLER_ITEM,
    day: dayOfTime(s.time),
    tanks: cellarTanksView(),
    recipes: CELLAR_RECIPES.map((r) => ({ id: r.id, base: r.base, qu: r.qu, result: r.result, distilled: r.distilled })),
  };
}
