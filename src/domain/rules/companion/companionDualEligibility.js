// 双修资格/候选池纯函数叶子——从 companionDualPrompt.js 下沉（judge/rules 的
// xueyaoBedRules 要用，但 companionDualPrompt 链 import npcTradeFlow→applyWrite→judgeTurn
// 循环）。零依赖重层：只引 intimacyGate 叶子/同伴槽定义/同伴档案数据。
import { intimacyGate, ARCHETYPE_INTIMACY } from "../npc/intimacyGateLeaf.js";
import { COMPANION_SLOTS } from "./companionSlots.js";
import { COMPANION_PROFILES, getCompanionProfile } from "../../data/npc/companionProfiles.js";

// ── 亲密资格判定（面板与打字共用同一纯函数）──
// 仅放行显式具亲密配置的角色：profile.intimacy 存在、或可亲密 archetype 命中
// ARCHETYPE_INTIMACY 默认表、或同伴档案具 nsfwProfile 亲密段；
// 且 intimacyGate 不判 forbidden（intimacy.forbidden === true 硬锁的一律剔除）。
export function canInviteToDual(profile, favor = 0) {
  if (!profile || typeof profile !== "object") return false;
  const hasConfig = profile.intimacy != null
    || (profile.archetype && ARCHETYPE_INTIMACY[profile.archetype] != null)
    || profile.nsfwProfile != null;
  if (!hasConfig) return false;
  return intimacyGate(profile, favor).forbidden !== true;
}

// ── 全同伴双修候选池（三重硬过滤）──
// ① 已解锁且随行（未留守，或留守坐标恰为当前据点当前房间）；
// ② 非纯兽态（灵兽须 human 形态）与非无灵造物（剔除 beast 无化形、mute 哑仆）；
// ③ 过 canInviteToDual 同一闸门。
export function listEligibleDualCompanions(state) {
  const companionState = state?.companionState || {};
  const roomName = state?.room?.name || "";
  const innerRoom = state?.innerRoomName || null;
  const out = [];
  for (const [key, slot] of Object.entries(companionState)) {
    if (!slot?.unlocked) continue;
    // 随行判定：stationed 留守他处者剔除；留守正是当前房间者视为在场
    const st = slot.stationed;
    if (st && !(st.roomName === roomName && (st.innerRoom ?? null) === innerRoom)) continue;
    const slotDef = COMPANION_SLOTS.find((s) => s.key === key) || {};
    const profile = getCompanionProfile?.(key) || COMPANION_PROFILES[key] || slot.data || {};
    // 兽态/哑仆过滤：无化形能力的 beast 槽、mute 标记、或当前形态非 human 的灵兽
    const form = slot.form || (slotDef.humanForm ? "human" : null);
    if (slotDef.beast && !slotDef.humanForm) continue;               // 纯兽（墨团）
    if (slotDef.humanForm && form !== "human") continue;             // 灵兽未化人形
    if (slot.mute === true || slotDef.mute === true) continue;       // 哑仆无灵造物
    const merged = { ...profile, ...(slot.data || {}) };
    const displayName = merged.humanName || merged.name || slotDef.humanName || slotDef.label;
    const favor = state?.varTree?.角色?.[displayName]?.好感度 ?? 0;
    if (!canInviteToDual(merged, favor)) continue;
    out.push({
      key,
      name: displayName,
      profile: merged,
      favor,
    });
  }
  return out;
}
