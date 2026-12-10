// FEAST-2 盛事并发额投影（Review 0001 修）：cap 占用按本 tick 流逝后状态计——
// 仪程钟在本 tick 内耗尽的盛事即散席，不占名额；否则长时间跳转跨午夜时，
// 将散未散的空壳会把当日婚礼/变体整日挤没（ hash 按日收口，过日不再来）。
import { buildWeddingConfig } from "./weddingFeast.js";
import { buildFuneralConfig, FUNERAL_KIND } from "./funeralVariants.js";
import { buildVariantConfig, VARIANT_KINDS } from "./feastVariants.js";
import { advanceCeremonyClock } from "./ceremony.js";

const configFor = (id, cast) => {
  const kind = cast?.kind;
  if (kind && VARIANT_KINDS.includes(kind)) return buildVariantConfig(kind, { id, district: cast?.district || "" });
  if (id.startsWith("wedding_")) return buildWeddingConfig({ id, district: cast?.district || "" });
  if (kind === FUNERAL_KIND) return buildFuneralConfig({ id, district: cast?.district || "" });
  return null;
};

// 在办盛事里「elapsed 时辰后仍在办」的计数——届时散席的不占额。
export function projectedRunningFeasts(varTree, elapsed) {
  let count = 0;
  for (const [id, c] of Object.entries(varTree?.世界?.盛事 || {})) {
    if (c?.status !== "running") continue;
    // FEAST-6 Review 必修：三城厨艺大赛不是宴事（设计稿 §6.3 cap 管红白宴事），不占并发额——
    // 否则 12 时辰赛期会把当日婚礼/变体/白事整日挤没（FEAST-2 同类旧 bug 不许复发）。
    if (c?.cast?.kind === "cookoff") continue;
    const config = configFor(id, c.cast);
    if (!config || !(elapsed > 0)) { count += 1; continue; }
    const projected = advanceCeremonyClock(config, c, elapsed);
    if (projected.status === "running") count += 1;
  }
  return count;
}

// 婚丧嫁娶频率护栏：同一据点一个月（30 天）内合计最多办 1 场红白喜事（成亲/白事/寿宴/开业/比武招亲/满月酒）。
// 厨艺大赛（cookoff）与玩家一生一次的拜师/出师席（baishi/chushi）不计入此据点月限。
export const DISTRICT_CEREMONY_COOLDOWN_DAYS = 30;
const NON_RED_WHITE_KINDS = new Set(["cookoff", "baishi", "chushi"]);

export function ceremonyDayOf(id, c) {
  if (Number.isFinite(c?.cast?.day)) return Math.floor(c.cast.day);
  if (Number.isFinite(c?.cast?.deathDay)) return Math.floor(c.cast.deathDay);
  if (Number.isFinite(c?.cast?.invitation?.day)) return Math.floor(c.cast.invitation.day);
  const m = String(id || "").match(/_(\d+)$/);
  if (m) return Number(m[1]);
  if (Number.isFinite(c?.clock?.startHour)) return Math.floor(c.clock.startHour / 24);
  if (Number.isFinite(c?.clock?.hour)) return Math.floor(c.clock.hour / 24);
  return null;
}

export function districtHasRecentCeremony(varTree, district, day, cooldownDays = DISTRICT_CEREMONY_COOLDOWN_DAYS) {
  if (!district) return false;
  for (const [id, c] of Object.entries(varTree?.世界?.盛事 || {})) {
    if (!c || c?.cast?.district !== district) continue;
    const kind = c?.cast?.kind;
    if (kind && NON_RED_WHITE_KINDS.has(kind)) continue;
    if (c.status === "running") return true;
    const evDay = ceremonyDayOf(id, c);
    if (evDay != null && day >= evDay && day - evDay < cooldownDays) return true;
  }
  return false;
}

// 已在婚账成过亲的人物名集合（无论喜宴在办还是已散席），防止同一 NPC 反复成亲或再去比武招亲。
export function marriedNamesOf(varTree) {
  const out = new Set();
  for (const [id, c] of Object.entries(varTree?.世界?.盛事 || {})) {
    if (!String(id).startsWith("wedding_") && c?.cast?.kind !== "wedding") continue;
    for (const name of c?.cast?.couple || []) if (name) out.add(name);
  }
  return out;
}

// 同一主角在冷却期内不重复办同类型变体盛事（如寿宴一年最多一次，开业/招亲至少隔 30 天）。
export function protagonistHostedVariantRecently(varTree, kind, protagonist, day, cooldownDays = DISTRICT_CEREMONY_COOLDOWN_DAYS) {
  if (!kind || !protagonist) return false;
  for (const [id, c] of Object.entries(varTree?.世界?.盛事 || {})) {
    if (!c || c?.cast?.kind !== kind || c?.cast?.protagonist !== protagonist) continue;
    if (c.status === "running") return true;
    const evDay = ceremonyDayOf(id, c);
    if (evDay != null && day >= evDay && day - evDay < cooldownDays) return true;
  }
  return false;
}
