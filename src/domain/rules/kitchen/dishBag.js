// 背包·食品栏：菜库（世界.驻灶.dishStore）就是背包里的「食盒」一格。
// 菜仍存在菜库里（上菜、踢馆、大赛照旧从这里取），背包只把它列进食品栏，
// 吃、送人都直接从菜库扣份数，不必先「出库」。纯函数，零 AI、零 UI。
import { genericDishEffect, COOKWARE } from "../economy/cooking.js";
import { dishTierOfScore } from "../../data/items/tierNames.js";
import { readStove } from "./qizaoLedger.js";
import { consumeStorePortion, packedDishItem } from "./cookDish.js";

const QUALITY_LADDER = ["白", "绿", "蓝", "紫", "橙", "红"];
const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

// 菜库一样菜在背包里的样子：名字即菜名，品阶随灶上评分档，份数随菜
export function storedDishItem(entry) {
  const tier = dishTierOfScore(entry.base);
  const by = entry.by && entry.by !== "玩家" ? `${entry.by}做的` : "";
  return {
    id: `dishbox:${entry.seq}`,
    name: entry.name,
    category: "food",
    quality: QUALITY_LADDER[tier.tier] || "白",
    tags: ["食品", "菜肴"],
    desc: entry.menuDesc || `${by}${entry.name}，盛在食盒里，还剩 ${entry.portions} 份。`,
    portions: entry.portions,
    dishScore: entry.base,
    dishTier: tier.name,
    dishBox: true,
    dishSeq: entry.seq,
    ...(entry.glow ? { glow: entry.glow } : {}),
  };
}

export const isStoredDishItem = (item) => Boolean(item && typeof item === "object" && item.dishBox === true && Number.isFinite(item.dishSeq));

export function storedDishItems(varTree) {
  return readStove(varTree).dishStore.map(storedDishItem);
}

const withDishStore = (store) => (prev) => {
  const world = obj(prev?.世界);
  return { ...(prev || {}), 世界: { ...world, 驻灶: { ...obj(world.驻灶), dishStore: store } } };
};

// 从食盒里端出一份交到手上（送人、交任务用）：菜库扣一份，背包多一件带 id 的打包菜
export function takeDishFromBox(state, seq, { time = state?.time ?? 0 } = {}) {
  const consumed = consumeStorePortion(readStove(state?.varTree).dishStore, seq);
  if (!consumed) return { refuse: "食盒里已经没有这道菜了。" };
  const entry = consumed.entry;
  const item = {
    ...packedDishItem({ ...entry, portions: 1 }),
    id: `packed_dish_${entry.seq}_${time}_${(state?.inv || []).length}`,
    techniqueId: entry.techniqueId || null,
    dishScore: entry.base,
  };
  return {
    item,
    changes: { varTree: withDishStore(consumed.store), inv: [...(state?.inv || []), item] },
  };
}

function healBy(state, techniqueId, cookwareId) {
  const maxHp = state?.char?.hp?.[1] ?? 100;
  const cur = Array.isArray(state?.char?.hp) ? state.char.hp[0] : maxHp;
  const pot = COOKWARE.find((c) => (c.id || c.name) === cookwareId) || null;
  const eff = genericDishEffect(techniqueId || "炖", pot, maxHp);
  const next = clamp(cur + (eff.hpDelta || 0), 0, maxHp);
  return { before: cur, after: next, char: { ...(state?.char || {}), hp: [next, maxHp] } };
}

// 从食盒里吃一份：回血照技法与锅具，菜库扣一份
export function eatDishFromBox(state, seq) {
  const consumed = consumeStorePortion(readStove(state?.varTree).dishStore, seq);
  if (!consumed) return { refuse: "食盒里已经没有这道菜了。" };
  const entry = consumed.entry;
  const heal = healBy(state, entry.techniqueId, entry.cookwareId);
  return {
    changes: { varTree: withDishStore(consumed.store), char: heal.char },
    logs: [{ t: "stat", text: `  吃下一份「${entry.name}」，气血 ${heal.before} → ${heal.after}。` }],
  };
}

export const isPackedDishItem = (item) => Boolean(item && typeof item === "object" && Array.isArray(item.tags) && item.tags.includes("打包菜"));

// 吃一件包袱里的打包菜：按记下的技法回血，没记技法按炖算
export function eatPackedDish(state, item) {
  const inv = state?.inv || [];
  const idx = item?.id != null ? inv.findIndex((it) => it?.id === item.id) : inv.findIndex((it) => it === item || it?.name === item?.name);
  if (idx < 0) return { refuse: "包袱里没有这份菜。" };
  const heal = healBy(state, item.techniqueId, null);
  return {
    changes: { inv: [...inv.slice(0, idx), ...inv.slice(idx + 1)], char: heal.char },
    logs: [{ t: "stat", text: `  吃下一份「${item.name}」，气血 ${heal.before} → ${heal.after}。` }],
  };
}
