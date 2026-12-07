// FEAST-5b 白事生死簿联动：横死/寿终口径、凶手吊唁修罗场判定、分家争产守恒。
// 全部确定性纯函数零 AI；遗产只来自死者真实持有（活随身或名册定义 carry），分配守恒不凭空造物。
import { seededRand } from "../../../utils/seededRandom.js";
import { liveCarryOf } from "../../../domain/rules/npc/itemDelivery.js";
import { RESIDENT_NPCS } from "../../../domain/data/npc/residentNpcs.js";

// ── 生死簿联动口径：violent=true 横死（杀气暗涌），无 violent 寿终/病故（平静白事）──
export function deathEntryOf(varTree, name) {
  return varTree?.世界?.生死?.[name] || null;
}
export const isViolentDeath = (entry) => !!entry?.violent;

// ── 凶手吊唁修罗场：玩家亲手杀死死者（killer==="玩家"）且到场行吊唁仪程时判定 ──
// 识破判定（确定性）：种子=丧事 id+死者名；伪装高则掩、眼功高则吊客识破——
// 玩家伪装/身法掩藏 vs 主丧一方眼功，骰面 seeded 可复现，AI 无票。
export const FEUD_MASK_STAT = "身法"; // 掩藏走身法/轻功既有属性（无独立伪装属性，如实不另造）
export function recognitionRoll(state, { eventId, deceased, mournerSpot = 4 } = {}) {
  const mask = Number(state?.char?.special?.[FEUD_MASK_STAT]) || 0;
  const rng = seededRand(Math.floor(Number(state?.time || 0) / 24), `feud|${eventId}|${deceased}`);
  const roll = Math.floor(rng() * 10) + 1; // 1-10
  // 识破线：主丧眼功+骰 > 玩家身法掩藏+5 → 当场识破
  const recognized = mournerSpot + roll > mask + 5;
  return { recognized, roll, mask, spot: mournerSpot };
}

// ── 分家争产：死者真实持有清单（活随身优先；未实例化回名册定义 carry，剔除已死标记）──
export function estateOf(state, deceasedName) {
  const live = liveCarryOf(state, deceasedName);
  if (Array.isArray(live)) return live.filter((e) => e && !e.stolen && !e.dropped && !e.sold);
  for (const list of Object.values(RESIDENT_NPCS || {})) {
    const def = (list || []).find((n) => n?.name === deceasedName);
    if (def?.carry) return def.carry.filter((e) => e && e.name).map((e) => ({ ...e }));
  }
  return [];
}
// 分配方案（确定性）：全部遗物归主丧家属（第一继承人），玩家无遗嘱份即无份——如实不造玩家份额。
// seed 留扩展：多名家属时按种子分股；v1 主丧一人继承，守恒断言=件数不少一件不多一件。
export function inheritancePlan(estate, { mourner } = {}) {
  return (estate || []).map((entry) => ({ to: mourner, entry }));
}
