// 铁匠与玉器（WO-26J）：原料随局势。
// 茶马云集时商路通畅、皮铁石料便宜，订制工料价下调一成；
// 屏上只注事实来由（局势名），不写成品叙事。

export const CARAVAN_CRAFT_MOD = 0.9; // 茶马云集：工料 -10%

const has = (lens, id) => (lens?.situations || []).some((s) => s.id === id);

/** 订制/毛料价格倍率：茶马云集 ×0.9，其余 1（无局势与改前完全一致）。 */
export function craftCostMod(lens) {
  return has(lens, "sit_tea_horse_fair") ? CARAVAN_CRAFT_MOD : 1;
}

/** 同源算价：base × 倍率取整。 */
export function craftQuote(baseCost, lens) {
  const mod = craftCostMod(lens);
  if (mod === 1) return baseCost;
  return Math.max(1, Math.round(baseCost * mod));
}

/** 屏上来由标签：茶马云集时给一行事实说明，否则 null。 */
export function craftNote(lens) {
  if (!has(lens, "sit_tea_horse_fair")) return null;
  const label = (lens.situations || []).find((s) => s.id === "sit_tea_horse_fair")?.label || "茶马云集";
  return `工料 -10%（${label}）`;
}
