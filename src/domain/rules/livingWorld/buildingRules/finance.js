// 钱庄与当铺（WO-26I）：局势影响利率与当价。
// 银根紧的局势（封锁、伤药紧俏、戒严、雪封）利率上浮、当铺压价收当、赎当加价；
// 市面兴旺的局势（茶马云集、粮米平价、香客盈门）利率下浮。利率微调幅度封顶 ±10%。

// 银根紧：流通受阻、人心惶惶，钱庄惜放、当铺压价。
export const TIGHT_SITUATIONS = Object.freeze(new Set([
  "sit_road_blockade", "sit_herb_shortage", "sit_jianghu_alert", "sit_snowstorm_seal",
]));
// 市面兴旺：商旅辐辏、吃喝便宜，银根松。
export const LOOSE_SITUATIONS = Object.freeze(new Set([
  "sit_tea_horse_fair", "sit_grain_cheap", "sit_pilgrim_crowded",
]));

export const BANK_RATE_STEP = 0.05; // 每张局势卡 5%
export const BANK_RATE_MIN_MULT = 0.9; // 微调下限（-10%）
export const BANK_RATE_MAX_MULT = 1.1; // 微调上限（+10%）

const countHits = (lens, set) => (lens?.situations || []).filter((s) => set.has(s.id)).length;

/** 钱庄利率倍率：紧 +5%/张、松 -5%/张，合计封顶 ±10%。无局势恒 1（与改前完全一致）。 */
export function bankRateMult(lens) {
  const tight = countHits(lens, TIGHT_SITUATIONS);
  const loose = countHits(lens, LOOSE_SITUATIONS);
  const raw = 1 + (tight - loose) * BANK_RATE_STEP;
  return Math.min(BANK_RATE_MAX_MULT, Math.max(BANK_RATE_MIN_MULT, raw));
}

/** 当铺收当价倍率：银根紧时朝奉压价一成。 */
export function pawnPledgeMod(lens) {
  return countHits(lens, TIGHT_SITUATIONS) > 0 ? 0.9 : 1;
}

/** 赎当价倍率：银根紧时赎当加价一成。 */
export function pawnRedeemMod(lens) {
  return countHits(lens, TIGHT_SITUATIONS) > 0 ? 1.1 : 1;
}

/** 显示与结算同源：质押价 = 卖价 × 0.8 × 收当倍率（向下取整，口径同原界面）。 */
export function pawnPledgeQuote(item, lens) {
  if (!item?.sellPrice) return 0;
  return Math.floor(item.sellPrice * 0.8 * pawnPledgeMod(lens));
}

/** 显示与结算同源：赎金 = 质押价 × 1.1 × 赎当倍率。 */
export function pawnRedeemQuote(pledgeValue, lens) {
  return Math.floor(pledgeValue * 1.1 * pawnRedeemMod(lens));
}

/** 钱庄屏顶部一行说明（事实标签，不写成品叙事）。无局势返回 null。 */
export function bankNote(lens) {
  const mult = bankRateMult(lens);
  if (mult === 1) return null;
  const causes = (lens?.situations || []).filter((s) => TIGHT_SITUATIONS.has(s.id) || LOOSE_SITUATIONS.has(s.id)).map((s) => s.label);
  const pct = Math.round((mult - 1) * 100);
  return `利率${pct > 0 ? "+" : ""}${pct}%${causes.length ? `（${causes.join("、")}）` : ""}`;
}

export function pawnNote(lens) {
  if (countHits(lens, TIGHT_SITUATIONS) === 0) return null;
  const causes = (lens?.situations || []).filter((s) => TIGHT_SITUATIONS.has(s.id)).map((s) => s.label);
  return `收当 -10%、赎当 +10%${causes.length ? `（${causes.join("、")}）` : ""}`;
}
