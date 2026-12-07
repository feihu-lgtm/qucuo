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
