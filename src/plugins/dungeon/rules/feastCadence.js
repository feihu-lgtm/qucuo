// 世事盛事的开张节奏（喜宴与寿宴 / 开业酒 / 比武招亲，红白喜事里「别人家的事」）。
// 旧口径按 (日,据点,种类) 各自掷签：22 个据点乘三四种，几乎天天把全图 3 场额度占满，
// 开局第二日丑时就能在玩家住的村里冒出一场寿宴（小狐狸实测）。现口径：
//   1. 开局头几日不开：新档先让人把村子走熟；
//   2. 全图按日掷一签，约三日一场；当日只开一种（喜宴或变体，由日种子定），不两条规则抢；
//   3. 全图同时最多一场世事盛事在办，当日开过就不再开；
//   4. 只在白天开席：卯正到午前，半夜不摆寿宴；
//   5. 据点按日种子洗牌，不总让排在名册头一个的鱼定村先中签。
// 玩家自己的拜师 / 出师席、满月酒（婚账溯源）与白事（生死簿溯源）各有真实来由，不受第 1~3 条约束。
import { ceremonyDayOf } from "./feastCap.js";

export const FEAST_GRACE_DAYS = 4;
export const FEAST_DAY_MOD = 3;
export const FEAST_OPEN_FROM_HOUR = 6;
export const FEAST_OPEN_TO_HOUR = 12;
export const WORLD_FEAST_RUNNING_CAP = 1;
export const WORLD_VARIANT_KINDS = Object.freeze(["shou", "kaiye", "biwu"]);

const hashOf = (s) => {
  let h = 2166136261;
  for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
};

const isWorldFeast = (id, c) => String(id).startsWith("wedding_") || WORLD_VARIANT_KINDS.includes(c?.cast?.kind);

/** 这一刻是不是开席的时辰（卯正到午前）。hour 为存档绝对时刻。 */
export function isFeastOpeningHour(hour) {
  const h = ((Math.floor(Number(hour) || 0) % 24) + 24) % 24;
  return h >= FEAST_OPEN_FROM_HOUR && h < FEAST_OPEN_TO_HOUR;
}

/** 这一日全图开哪一种世事盛事："wedding" | "variant" | null（不开）。 */
export function worldFeastKindOfDay(day) {
  const d = Math.floor(Number(day) || 0);
  if (d < FEAST_GRACE_DAYS) return null;
  if (hashOf(`feastday|${d}`) % FEAST_DAY_MOD !== 0) return null;
  return hashOf(`feastkind|${d}`) % 3 === 0 ? "wedding" : "variant";
}

/** 当日据点抽签顺序（日种子洗牌）。 */
export function worldFeastDistrictOrder(districts, day) {
  return [...districts].sort((a, b) => hashOf(`feastorder|${day}|${a}`) - hashOf(`feastorder|${day}|${b}`) || (a < b ? -1 : a > b ? 1 : 0));
}

/** 世事盛事的名额还空着：全图没有在办的，且今天没开过。 */
export function worldFeastSlotFree(varTree, day) {
  let running = 0;
  for (const [id, c] of Object.entries(varTree?.世界?.盛事 || {})) {
    if (!c || !isWorldFeast(id, c)) continue;
    if (c.status === "running") running += 1;
    if (ceremonyDayOf(id, c) === day) return false;
  }
  return running < WORLD_FEAST_RUNNING_CAP;
}

/** 一条世事盛事规则此刻能不能开张：时辰、当日签、名额三样都过才行。 */
export function canOpenWorldFeast(varTree, hour, kind) {
  const day = Math.floor((Math.floor(Number(hour) || 0)) / 24);
  return isFeastOpeningHour(hour) && worldFeastKindOfDay(day) === kind && worldFeastSlotFree(varTree, day);
}
