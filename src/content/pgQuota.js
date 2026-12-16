// PG（AI Studio Playground）每日额度表：调用球按它画「每个型号今天用了多少、还剩多少」。
// 来源：GG 公益站教程 2026-12-16 版额度表（4-argon 已在 PG 下线）。额度按 Google 账号、按型号分开计，
// 次数与 token 任一先用完即停，太平洋时间零点（北京时间约下午四点）重置；单号另有每分钟 12 次的上限。
// 值是社区实测口径，Google 随时会调，表里没有的型号不画额度条。
export const PG_TIERS = Object.freeze([
  { id: "", name: "不计" },
  { id: "free", name: "免费" },
  { id: "pro", name: "Pro" },
  { id: "ultra", name: "Ultra" },
]);

const Q = (calls, tokens) => ({ calls, tokens });

export const PG_QUOTAS = Object.freeze({
  "gemini-4-argon": { free: null, pro: null, ultra: null, note: "已在 PG 下线" },
  "gemini-4-carbon": { free: null, pro: null, ultra: Q(150, 20e6) },
  "gemini-4-neon": { free: null, pro: Q(50, 15e6), ultra: Q(100, 20e6) },
  "gemini-4-hydrogen": { free: Q(50, 10e6), pro: Q(100, 25e6), ultra: Q(150, 35e6) },
  "gemini-3.1-pro-preview": { free: null, pro: Q(50, 13e6), ultra: Q(100, 16e6) },
  "gemini-3.8-flash": { free: Q(50, 5e6), pro: Q(100, 25e6), ultra: Q(150, 30e6) },
  "gemini-3.6-flash": { free: Q(50, 5e6), pro: Q(100, 25e6), ultra: Q(150, 30e6) },
  "gemini-3-flash-preview": { free: Q(50, 5e6), pro: Q(100, 11e6), ultra: Q(150, 15e6) },
  "gemini-3.5-flash-lite": { free: Q(100, 11e6), pro: Q(100, 25e6), ultra: Q(150, 30e6) },
  "gemini-3.1-flash-lite": { free: Q(100, 5e6), pro: Q(100, 11e6), ultra: Q(150, 15e6) },
});

// 型号键（已剥掉渠道前缀，见 aiUsage.usageModelKey）→ 该档额度；
// 返回 undefined = 表里没有这个型号；null = 这一档用不了
export function pgQuotaOf(modelKey, tier) {
  if (!tier) return undefined;
  const key = String(modelKey || "").toLowerCase().replace(/-(?:minimal|low|medium|high)$/, "");
  const row = PG_QUOTAS[key];
  if (!row) return undefined;
  return row[tier] ?? null;
}
