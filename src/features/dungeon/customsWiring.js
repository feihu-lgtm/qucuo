// customs 接线（features 层纯函数，零 AI）：19 家风俗包接入盛事通则引擎。
// 铁律：种子只作提示词种子进 facts（喂 AI 提示词），绝不直出正文/日志；
// 必备席面/禁忌/势力加分全部确定性判定，记事实行不预制叙事。
import { customsFor } from "../../plugins/dungeon/data/customs/index.js";
import { FUNERAL_KIND } from "../../domain/rules/dungeon/funeralVariants.js";

import { getResidentNpcByName } from "../../domain/data/npc/residentNpcs.js";

// 主家名册档案定包（调度裁决）：宴事风俗随主家的人——cast.protagonist/couple/coupleNames/mourner
// 逐一经 resident 名册取 npc.faction 命中包；死者（deceased）不作主家。取不到再回落 district。
export function packForCast(cast) {
  if (!cast) return null;
  const hosts = [
    cast.protagonist,
    ...(Array.isArray(cast.coupleNames) ? cast.coupleNames : []),
    ...(Array.isArray(cast.couple) ? cast.couple : []),
    cast.mourner,
  ].filter(Boolean);
  for (const name of hosts) {
    const npc = getResidentNpcByName(name);
    if (npc?.faction) {
      const hit = customsFor(npc.faction);
      if (hit) return hit;
    }
  }
  return customsFor(cast.district) || (cast.faction ? customsFor(cast.faction) : null) || null;
}

const sideOf = (pack, kind) => (kind === FUNERAL_KIND ? pack?.funeral : pack?.feast) || null;

// 必备席面名录（确定性比对用）；无包/无名录 → 空数组（不扣分不炸）。
export function requiredBanquetOf(pack, kind) {
  const side = sideOf(pack, kind);
  return Array.isArray(side?.banquet) ? side.banquet : [];
}

export function packTaboosOf(pack, kind) {
  const side = sideOf(pack, kind);
  return Array.isArray(side?.taboos) ? side.taboos : [];
}

// 名录比对：必备条目按菜名包含匹配（确定性，无骰子）——任何一道已上菜名包含该必备词即算命中。
export function missingRequired(servedNames, required) {
  const names = (Array.isArray(servedNames) ? servedNames : []).map((n) => String(n || ""));
  return (required || []).filter((req) => !names.some((n) => n.includes(req)));
}

// 宾客是否属该包：faction/aliases 命中，或本就是宴事据点本地 resident（district 主家族口径）。
export function dinerBelongsToPack(npc, pack, district) {
  if (!pack) return false;
  const factions = [pack.faction, ...(pack.aliases || [])];
  if (npc?.faction && factions.includes(npc.faction)) return true;
  if (npc?.homeDistrict && npc.homeDistrict === district) return true;
  return false;
}

// 提示词种子行：只进 facts（AI 提示词），短词组拼接、绝不作正文直出。
// 返回数组元素，由调用方并入 facts 数组。
export function customsSeedFacts(pack, kind) {
  const side = sideOf(pack, kind);
  if (!side) return [];
  const lines = [];
  if (side.stageSeeds?.length) lines.push(`风俗种子·仪程：${side.stageSeeds.join("、")}`);
  if (side.musicSeeds?.length) lines.push(`风俗种子·礼乐：${side.musicSeeds.join("、")}`);
  if (side.climaxLeans?.length) lines.push(`风俗种子·压轴倾向：${side.climaxLeans.join("、")}`);
  return lines;
}

// 散席必备缺失扣分档（确定性）：每缺一道 -3（第二位计量条），由调用方记 meterLog 事实行。
export const MISSING_STAPLE_COST = 3;
// 势力 ripple 定档：三巡圆满挂一次 +2（走既有 applyFactionRipple 通道，不另造）。
export const CUSTOMS_RIPPLE_DELTA = 2;
