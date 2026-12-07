// customs 接线（features 层纯函数，零 AI）：19 家风俗包接入盛事通则引擎。
// 铁律：种子只作提示词种子进 facts（喂 AI 提示词），绝不直出正文/日志；
// 必备席面/禁忌/势力加分全部确定性判定，记事实行不预制叙事。
import { customsFor } from "../../plugins/dungeon/data/customs/index.js";
import { FUNERAL_KIND } from "../../plugins/dungeon/rules/funeralVariants.js";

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

// 宾客是否属该包（Review 0001 修）：只看人与包的名录关系——npc.faction 或 npc.homeDistrict
// 命中包 faction/aliases 才算本包人。不可拿宴事据点反套：峨眉主家在锦官城办宴，
// 锦官城本地宾客不因「人在席上」就背峨眉的忌口。
export function dinerBelongsToPack(npc, pack) {
  if (!pack || !npc) return false;
  const keys = [pack.faction, ...(pack.aliases || [])];
  if (npc.faction && keys.includes(npc.faction)) return true;
  if (npc.homeDistrict && keys.includes(npc.homeDistrict)) return true;
  return false;
}

// 包是否锚在该宴事据点：district 落包（含 aliases）时，档案取不着的本地宾客才按主家族口径并入。
export function packAnchoredAt(pack, district) {
  if (!pack || !district) return false;
  return pack.faction === district || (pack.aliases || []).includes(district);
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

import { districtFactionOf, isFactionNode, isTownNode } from "../../domain/data/factions/factionWeb.js";

// ripple 落账目标（Review 三轮修）：势力声誉账只认 factionWeb 真实节点——
// pack.faction 是节点走本家（唐门族人办宴赏唐门不赏地名）；不是节点则试 aliases 里第一个节点；
// 全取不到（天都镇/丹霞城等城镇无势力节点）返回 null——不另造账、不空挂。
export function rippleTargetOf(pack, district = null) {
  if (!pack) return null;
  // 明确势力包（唐门、喇嘛庙……）恒归宿主势力，不论在哪办宴
  if (isFactionNode(pack.faction)) return pack.faction;
  // 实际场地命中本包据点锚点时优先归该据点：焚风渡办的丹霞包归噶举山人，不归丹霞城的萨迦世家
  if (district && packAnchoredAt(pack, district)) {
    if (isFactionNode(district)) return district;
    const local = districtFactionOf(district);
    if (local) return local;
    if (isTownNode(district)) return null; // 无主城镇交给 townTargetOf
  }
  for (const a of pack.aliases || []) if (isFactionNode(a)) return a;
  // 包锚的据点有坐地势力（丹霞城→萨迦世家），与店铺价格同源
  for (const name of [pack.faction, ...(pack.aliases || [])]) { const f = districtFactionOf(name); if (f) return f; }
  return null;
}

// 城镇声望落账目标：场地（或包锚的据点）既不是势力节点、也没有坐地势力（天都镇）时，
// 三巡圆满记到该城镇的城镇声望上（factionWeb.js），经店铺价格系数回到玩法里。
export function townTargetOf(pack, district = null) {
  if (!pack || rippleTargetOf(pack, district)) return null;
  if (district && packAnchoredAt(pack, district) && isTownNode(district)) return district;
  for (const name of [pack.faction, ...(pack.aliases || [])]) if (isTownNode(name)) return name;
  return null;
}

// 散席必备缺失扣分档（确定性）：每缺一道 -3（第二位计量条），由调用方记 meterLog 事实行。
export const MISSING_STAPLE_COST = 3;
// 势力 ripple 定档：三巡圆满挂一次 +2（走既有 applyFactionRipple 通道，不另造）。
export const CUSTOMS_RIPPLE_DELTA = 2;
