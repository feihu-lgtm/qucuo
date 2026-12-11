// 背包分栏：武器装备、食品（含食盒里的菜）、食材（食材袋）、药品、任务道具、杂物。
// 同一个背包只换陈列，不改存档；食品栏把菜库当作食盒一格列进来（domain/rules/kitchen/dishBag.js）。
import { pouchView } from "../domain/rules/economy/pouch.js";
import { dayOfTime } from "../domain/rules/economy/pouch.js";
import { storedDishItems, isStoredDishItem, isPackedDishItem } from "../domain/rules/kitchen/dishBag.js";

export { isStoredDishItem, isPackedDishItem };

export const BAG_TABS = Object.freeze([
  Object.freeze({ key: "all", label: "全部" }),
  Object.freeze({ key: "gear", label: "武器装备" }),
  Object.freeze({ key: "food", label: "食品" }),
  Object.freeze({ key: "pouch", label: "食材" }),
  Object.freeze({ key: "med", label: "药品" }),
  Object.freeze({ key: "quest", label: "任务道具" }),
  Object.freeze({ key: "misc", label: "杂物" }),
]);

const GEAR_CATEGORIES = new Set(["weapon", "armor", "accessory"]);
const GEAR_TAGS = /^(武器|衣甲|饰品|衣物|护具|兵器)$/;
const QUEST_TAGS = /^(任务|证物|信物|钥匙|委托)$/;
const MED_TAGS = /药|丹|疗伤|解毒/;
const FOOD_TAGS = /^(食品|菜|菜肴|打包菜|主食|零嘴|干粮|酒|点心|小吃)$/;

const tagsOf = (it) => (it && typeof it === "object" && Array.isArray(it.tags) ? it.tags : []);

/** 一件东西归哪一栏（食材袋里的料由 pouchView 先认走，这里只分其余的） */
export function bagSectionOf(item) {
  if (typeof item !== "object" || !item) return "misc";
  const tags = tagsOf(item);
  if (GEAR_CATEGORIES.has(item.category) || tags.some((t) => GEAR_TAGS.test(t))) return "gear";
  if (item.commissionId || tags.some((t) => QUEST_TAGS.test(t))) return "quest";
  if (item.category === "food" || tags.some((t) => FOOD_TAGS.test(t))) return "food";
  if (item.category === "medicine" || tags.some((t) => MED_TAGS.test(t))) return "med";
  return "misc";
}

/**
 * 整个背包的分栏陈列。返回 { pouch, dishes, sections: { gear, food, med, quest, misc } }，
 * 各栏是背包下标数组；dishes 是食盒里的菜（虚拟物件，带 dishBox / dishSeq）。
 */
export function bagView(inv, time, varTree) {
  const list = Array.isArray(inv) ? inv : [];
  const pouch = pouchView(list, dayOfTime(time));
  const sections = { gear: [], food: [], med: [], quest: [], misc: [] };
  for (const i of pouch.restIndices) sections[bagSectionOf(list[i])].push(i);
  const dishes = storedDishItems(varTree);
  const counts = {
    all: pouch.restIndices.length + dishes.length + (pouch.used || 0),
    gear: sections.gear.length,
    food: sections.food.length + dishes.length,
    pouch: pouch.used || 0,
    med: sections.med.length,
    quest: sections.quest.length,
    misc: sections.misc.length,
  };
  return { pouch, dishes, sections, counts };
}

/** 能拿出手送人的东西：背包里的件，加上食盒里的菜 */
export function giftableItems(inv, varTree) {
  return [...(Array.isArray(inv) ? inv : []), ...storedDishItems(varTree)];
}
