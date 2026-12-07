// COOK-7B 围炉夜话线索事实包（烹饪设计稿 L207）：确定性纯函数、零 AI、绝不预制正文。
// 本单只出两类：玩家未持有的锅具下落、今日货郎暗格黑市秘货；地宫机关口诀待 DUNGEON-3/4 搬迁后接。
// 已在夜话里透露过的（世界.围炉夜话.told）不再重复。
import { COOKWARE, cookwareFoundFlag } from "../economy/cooking.js";
import { genPeddlerDarkStock } from "../npc/dailyShop.js";

export const FIRESIDE_TOLD_CAP = 60;

function hashOf(text) {
  let h = 2166136261;
  for (const ch of String(text)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return h;
}
const nameOf = (it) => (typeof it === "object" ? it?.name : it) || null;

export function firesideLedgerOf(varTree) {
  const raw = varTree?.世界?.围炉夜话 || {};
  return { day: raw.day ?? null, told: Array.isArray(raw.told) ? raw.told : [] };
}

const cookwareWhere = (c, foundCount) => {
  if (c.ground && !(c.groundGate > foundCount)) return { place: c.ground, how: "地上可捡" };
  const shop = (c.sellAt || [])[0];
  return shop ? { place: `${shop.district}·${shop.shop}`, how: "铺子有售" } : null;
};

// state: { inv, flags, varTree }；dayKey 与货郎暗格同一日键（调用方给，纯函数不读时钟）
export function firesideClues(state, { dayKey, region, day = 0 } = {}) {
  const inv = state?.inv || [];
  const flags = state?.flags || [];
  const owned = new Set(inv.map(nameOf).filter(Boolean));
  const told = new Set(firesideLedgerOf(state?.varTree).told);
  const foundCount = COOKWARE.filter((c) => !c.default && flags.includes(cookwareFoundFlag(c.id))).length;
  const out = [];
  const pots = COOKWARE
    .filter((c) => !c.default && !owned.has(c.name) && !flags.includes(cookwareFoundFlag(c.id)) && !told.has(`cookware:${c.id}`))
    .map((c) => ({ c, where: cookwareWhere(c, foundCount) }))
    .filter((x) => x.where)
    .sort((a, b) => hashOf(`${day}:${a.c.id}`) - hashOf(`${day}:${b.c.id}`));
  if (pots[0]) out.push({ id: `cookware:${pots[0].c.id}`, type: "锅具下落", name: pots[0].c.name, quality: pots[0].c.quality, place: pots[0].where.place, how: pots[0].where.how });
  if (dayKey) {
    const dark = genPeddlerDarkStock(dayKey, region || undefined, { inv })
      .filter((it) => String(it?.id || "").startsWith("peddler_dark_") && !owned.has(it.name) && !told.has(`black:${dayKey}:${it.name}`));
    if (dark[0]) out.push({ id: `black:${dayKey}:${dark[0].name}`, type: "黑市秘货", name: dark[0].name, price: dark[0].price, place: "走街货郎暗格", when: "今日" });
  }
  return out;
}
