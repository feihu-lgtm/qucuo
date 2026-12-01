// 全同伴双修提示词引擎（WO-27A）：候选过滤、真实回执硬账、通用提示词拼装。
// 铁律：模板里严禁写死理论奖励——一切收益按结算纯函数返回的真实 receipt 拼硬账头，
// 未回血/好感满上限/未发状态时绝不虚报。预制的是提示词不是正文，正文永远 AI 写。
import { intimacyGate, ARCHETYPE_INTIMACY } from "../npc/intimacy.js";
import { COMPANION_SLOTS } from "../companion/companionSlots.js";
import { COMPANION_PROFILES, getCompanionProfile } from "../../data/npc/companionProfiles.js";
import { affectionOf } from "../npc/npcTradeFlow.js";
import { loadCopy } from "../../../copy/loadCopy.js";

// ── 三地双修氛围底稿（表/里两境场景锚）──
export const VENUE_DUAL_AMBIENCE = {
  huachi: {
    label: "天都花池·浮花暖泉",
    surfaceScene: "白麻石内池水雾蒸腾，格桑干花与藏红花丝浮沉水面，隔着彩绘八宝木屏听窗外鹰曲夜涛，借高原硫磺地脉暖力对坐调匀气血",
    innerScene: "白麻石私汤水雾迷离，紫铜酥油灯影映着水面浮动的格桑花瓣与藏红花丝，温滑泉水漫过锁骨与饱满胸乳，花瓣粘上泛红湿滑的雪肤，每一次水中深顶都激起哗啦水响与咕啾泥泞声，混入窗外鹰曲急流",
  },
  xueyao: {
    label: "雪山寒榻·素绡冰玉",
    surfaceScene: "幽蓝冰晶石室纤尘不染，素白冰蚕纱帐垂落，昆仑雪瑶床三尺凝霜而玉髓微温，二人隔纱盘膝四掌相抵，头顶真气化作袅袅白雾",
    innerScene: "幽蓝冰晶石室静极无声，雪峰冷光透过素白冰蚕软绡洒在澄澈如脂的雪瑶床上，玉面彻骨微凉与两人赤裸纠缠的滚烫肉体交激出淋漓香汗，静室将唇舌啾啧声与结合处噗嗤水声放大得纤毫毕现",
  },
  huanhua: {
    label: "锦官画舫·红烛听雨",
    surfaceScene: "江心独立画舫随浣花溪夜水缓缓轻摇，湘妃竹帘外细雨敲篷，瑞兽铜炉吐出清浅佩兰沉香，二人临窗对坐品茗合气",
    innerScene: "江心画舫随夜雨江波一摇一晃，绛纱宫灯透过芙蓉软烟罗映出两人交叠耸动的修长剪影，沐过佩兰玫瑰汤的娇躯滑腻幽香，红烛泪垂、画船摇晃与帐内咕啾吞吐声、失控哭喘声同频共振",
  },
};

// 三分支模板外置 src/copy/companionDualTemplates.txt（copy-gate：预制提示词不进代码内联），
// 代码只做占位符拼装——{fact} 硬账头由真实回执动态生成，模板里严禁写死理论收益。
const DUAL_TEMPLATES = (() => {
  const raw = loadCopy("companionDualTemplates.txt");
  const out = {};
  for (const part of raw.split(/^@@/m)) {
    const line = part.trim();
    if (!line) continue;
    const nl = line.indexOf("\n");
    if (nl > 0) out[line.slice(0, nl).trim()] = line.slice(nl + 1).trim();
  }
  return out;
})();

function fillDualTemplate(tpl, slots) {
  return tpl.replace(/\{(\w+)\}/g, (m, k) => (slots[k] != null ? String(slots[k]) : m));
}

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
    const favor = affectionOf(state?.varTree, merged.humanName || merged.name || slotDef.humanName || slotDef.label);
    if (!canInviteToDual(merged, favor)) continue;
    out.push({
      key,
      name: merged.humanName || merged.name || slotDef.humanName || slotDef.label,
      profile: merged,
      favor,
    });
  }
  return out;
}

// ── 真实回执硬账头：有什么真实增量写什么，绝不虚报 ──
// receipt = { gateUnlocked, silverPaid, hpRestored, actualPotDelta, actualFavorDelta, appliedBuffName }
export function formatDualReceiptFact(name, ambienceLabel, modeLabel, receipt = {}) {
  const parts = [`玩家邀同伴${name}在${ambienceLabel}${modeLabel}`];
  if (receipt.silverPaid > 0) parts.push(`花费${receipt.silverPaid}两`);
  if (receipt.hpRestored) parts.push("双方气血回满");
  if (receipt.actualPotDelta > 0) parts.push(`潜能+${receipt.actualPotDelta}`);
  if (receipt.actualFavorDelta > 0) parts.push(`${name}好感+${receipt.actualFavorDelta}`);
  else parts.push(`${name}今日好感已至上限未再额外增长`);
  if (receipt.appliedBuffName) parts.push(`获${receipt.appliedBuffName}状态`);
  return `【已定硬账：${parts.join("，")}】`;
}

// ── 通用提示词拼装器：三分支（未过线清谈 / 过线表世界合修 / 过线里世界双修）──
export function buildUniversalCompanionDualPrompt(state, companion, venue, nsfwOn, receipt = {}) {
  const ambience = VENUE_DUAL_AMBIENCE[venue];
  if (!ambience) throw new Error(`未知双修场所: ${venue}`);
  const name = companion?.name || companion?.humanName || "同伴";
  const personality = companion?.profile?.personality || companion?.personality || "性情未详";
  const intimacyStyle = companion?.profile?.intimacy?.style || companion?.intimacy?.style || "缠绵沉醉";
  const nsfwProfile = companion?.profile?.nsfwProfile || companion?.nsfwProfile;
  const derivedBodyAndNsfw = nsfwProfile?.body || nsfwProfile?.desc
    || `${companion?.profile?.gender || ""}相，${companion?.profile?.archetype || "江湖"}气质`; // 无 nsfw 段回退公开体貌+archetype 推演
  const ledger = state?.varTree?.角色?.[name]?.旧账 || state?.varTree?.角色?.[name]?.心账 || null;
  const recentLedger = typeof ledger === "string" && ledger ? ledger.slice(0, 60) : null;

  if (!receipt.gateUnlocked) {
    return fillDualTemplate(DUAL_TEMPLATES.locked, {
      fact: formatDualReceiptFact(name, ambience.label, "清谈护法", receipt),
      personality, surfaceScene: ambience.surfaceScene, name,
    });
  }
  if (!nsfwOn) {
    return fillDualTemplate(DUAL_TEMPLATES.surface, {
      fact: formatDualReceiptFact(name, ambience.label, "同参合修", receipt),
      personality, surfaceScene: ambience.surfaceScene, name,
      ledgerClause: recentLedger ? `，二人近期旧账有「${recentLedger}」` : "",
    });
  }
  return fillDualTemplate(DUAL_TEMPLATES.inner, {
    fact: formatDualReceiptFact(name, ambience.label, "解衣双修", receipt),
    personality, intimacyStyle, derivedBodyAndNsfw, innerScene: ambience.innerScene, name,
    ledgerClause: recentLedger ? `，二人近期共历「${recentLedger}」` : "",
  });
}
