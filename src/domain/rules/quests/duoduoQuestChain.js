// X7 元朵朵三段个人支线状态机与 C10/C11/C12 接口契约
// 覆盖：
//   第一段《假地契与少主心》（comp_quest_yuanduoduo）：解开心结、解锁《少主真眼》与真少主态智谋觉醒（3 → 7）
//   第二段《十里红妆·抢婚》（comp_quest_yuanduoduo_2_heist）：三条硬闸（force / persuade / stealth）并写回 varTree.世界.事件录
//   第三段《雪山瑶池·心心相印》（comp_quest_yuanduoduo_3_romance）：自然暗示、心愿条目、引用 C11 私密胜景打 duoduo_cg_yaochi_ready 旗标给 C12，结算写入 varTree.世界.定情["adv_yuanduoduo"]
import {
  CORE_COMPANION_QUEST_BY_ID,
  EXTENDED_COMPANION_QUEST_BY_ID,
} from "../../data/quests/coreCompanionQuests.js";
import { activeCompanion, reserveCompanion } from "../companion/companion.js";
import { getCoreCompanion, readTrust, resolveEffectiveSevenDims } from "../companion/coreCompanions.js";
import { hasCompanionPerk } from "../character/perks.js";

export const DUODUO_COMPANION_ID = "adv_yuanduoduo";
export const DUODUO_COMPANION_NAME = "元朵朵";
export const DUODUO_TRUE_EYE_PERK_ID = "cp_duoduo_true_eye";
export const DUODUO_TRUE_HEIR_FLAG = "duoduo_true_heir_awakened";
export const DUODUO_STAGE2_QUEST_ID = "comp_quest_yuanduoduo_2_heist";
export const DUODUO_STAGE3_QUEST_ID = "comp_quest_yuanduoduo_3_romance";
export const DUODUO_STAGE2_DONE_FLAG = "comp_quest_yuanduoduo_2_done";
export const DUODUO_STAGE3_DONE_FLAG = "comp_quest_yuanduoduo_3_done";
export const DUODUO_HEIST_METHOD_FLAG = "duoduo_heist_method";
export const DUODUO_HEIST_EVENT_ID = "duoduo_wedding_heist";
export const DUODUO_CG_ID = "duoduo_yaochi";
export const DUODUO_CG_READY_FLAG = "duoduo_cg_yaochi_ready";
export const DUODUO_CG_VIEWED_FLAG = "duoduo_cg_yaochi_viewed";
export const DUODUO_HINT_SENT_FLAG = "duoduo_yaochi_hint_sent";
export const DUODUO_SOULMATE_FLAG = "duoduo_soulmate_unlocked";

export const DUODUO_HEIST_METHODS = Object.freeze(["force", "persuade", "stealth"]);
export const DUODUO_ROMANCE_SCENIC_TAGS = Object.freeze(["温泉", "瀑布", "雅间"]);

// 引用 C11（#988 §4.2）全据点私密胜景清单中命中 温泉 / 瀑布 / 雅间 的标准胜景标识
export const DUODUO_ROMANCE_SCENIC_IDS = Object.freeze([
  "雪山派:瑶池暖泉",
  "雪山派:飞瀑冰帘",
  "雅江:峡谷赤壁温泉",
  "打箭炉:折多河暖汤岩洞",
  "雾隐寨:灵泉花雾谷",
  "天都镇:沉香暖阁雅间",
  "锦官城:芙蓉私院水榭",
  "丹霞城:暗香暖榻雅室",
  "鱼定土司:暖炉梅花轩",
  "蜀南唐堡:翠竹飞瀑深涧",
  "玉泉寨:玉泉水帘洞",
]);

const SCENIC_ID_SET = new Set(DUODUO_ROMANCE_SCENIC_IDS);
const SCENIC_ROOM_NAME_SET = new Set(DUODUO_ROMANCE_SCENIC_IDS.map((id) => id.split(":")[1]));
const SCENIC_TAG_SET = new Set(DUODUO_ROMANCE_SCENIC_TAGS);

function readFavor(state = {}) {
  const fromFavor = state.favor?.[DUODUO_COMPANION_NAME] ?? state.favor?.[DUODUO_COMPANION_ID];
  if (Number.isFinite(fromFavor)) return fromFavor;
  const fromVarTree = state.varTree?.角色?.[DUODUO_COMPANION_NAME]?.好感度;
  return Number.isFinite(fromVarTree) ? fromVarTree : 0;
}

const hasFlag = (flags, name) => (Array.isArray(flags) ? flags.includes(name) : !!flags?.[name]);

export function isDuoduoStage1Done(flags = {}) {
  return hasFlag(flags, "comp_quest_yuanduoduo_A")
    || hasFlag(flags, "comp_quest_yuanduoduo_B")
    || hasFlag(flags, DUODUO_TRUE_HEIR_FLAG);
}

export function isDuoduoStage2Done(flags = {}) {
  return hasFlag(flags, DUODUO_STAGE2_DONE_FLAG);
}

export function isDuoduoStage3Done(flags = {}, varTree = null) {
  return hasFlag(flags, DUODUO_STAGE3_DONE_FLAG) || varTree?.世界?.定情?.[DUODUO_COMPANION_ID]?.tier === "soulmate";
}

// 判定元朵朵当前是否随行（active 或 reserve）
export function isDuoduoFollowing(companionState) {
  const members = [activeCompanion(companionState), reserveCompanion(companionState)].filter(Boolean);
  return members.some((m) => {
    const core = getCoreCompanion(m.key) || getCoreCompanion(m.label) || getCoreCompanion(m.data?.name);
    return core?.id === DUODUO_COMPANION_ID;
  });
}

// 从 varTree.世界.事件录 或 flags 读取抢婚方式（供第三段 CG 剧本回调）
export function readDuoduoHeistMethod(state = {}) {
  const records = state.varTree?.世界?.事件录;
  if (Array.isArray(records)) {
    const found = records.find((e) => e?.id === DUODUO_HEIST_EVENT_ID && DUODUO_HEIST_METHODS.includes(e?.heistMethod));
    if (found) return found.heistMethod;
  }
  const flagMethod = Array.isArray(state.flags) ? null : state.flags?.[DUODUO_HEIST_METHOD_FLAG];
  return DUODUO_HEIST_METHODS.includes(flagMethod) ? flagMethod : null;
}

// 第一段《假地契与少主心》资格校验
export function evaluateDuoduoStage1(state = {}) {
  const quest = CORE_COMPANION_QUEST_BY_ID.comp_quest_yuanduoduo;
  const flags = state.flags || {};
  const reasons = [];
  if (isDuoduoStage1Done(flags)) {
    reasons.push("该随从个人支线已完结");
  }
  const hasItemOrFlag = (quest.requiresAnyItemOrFlag || []).some((k) =>
    hasFlag(flags, k) || (state.inventory || []).some((it) => (typeof it === "string" ? it : it?.name) === k),
  );
  if (!hasItemOrFlag) {
    reasons.push(`需持有或见过: ${(quest.requiresAnyItemOrFlag || []).join(" / ")}`);
  }
  const favor = readFavor(state);
  if (favor < quest.requiresFavor) {
    reasons.push(`好感不足（需 ≥ ${quest.requiresFavor}）`);
  }
  const trust = readTrust(state.companionState, DUODUO_COMPANION_ID).score;
  if (trust < quest.requiresTrust) {
    reasons.push(`信任不足（需 ≥ ${quest.requiresTrust}）`);
  }
  return { eligible: reasons.length === 0, reasons, quest };
}

// 第二段《十里红妆·抢婚》资格校验：第一段完成 + 好感 ≥ 70 + 信任 ≥ 65
export function evaluateDuoduoStage2(state = {}) {
  const quest = EXTENDED_COMPANION_QUEST_BY_ID[DUODUO_STAGE2_QUEST_ID];
  const flags = state.flags || {};
  const reasons = [];

  if (isDuoduoStage2Done(flags)) {
    reasons.push("《十里红妆·抢婚》已完结");
  }
  if (!isDuoduoStage1Done(flags)) {
    reasons.push("需先完成第一段支线《假地契与少主心》");
  }
  const favor = readFavor(state);
  if (favor < quest.requiresFavor) {
    reasons.push(`好感不足（需 ≥ ${quest.requiresFavor}）`);
  }
  const trust = readTrust(state.companionState, DUODUO_COMPANION_ID).score;
  if (trust < quest.requiresTrust) {
    reasons.push(`信任不足（需 ≥ ${quest.requiresTrust}）`);
  }

  return { eligible: reasons.length === 0, reasons, quest };
}

// 结算第二段《十里红妆·抢婚》：验证三条硬闸之一，写入 varTree.世界.事件录 与完成旗标
export function completeDuoduoHeist(heistMethod, state = {}) {
  if (!DUODUO_HEIST_METHODS.includes(heistMethod)) {
    throw new Error(`非法的抢婚方式: ${heistMethod}（仅支持 ${DUODUO_HEIST_METHODS.join(" / ")}）`);
  }
  const prevFlags = state.flags || {};
  const nextFlags = {
    ...prevFlags,
    [DUODUO_STAGE2_DONE_FLAG]: true,
    [DUODUO_HEIST_METHOD_FLAG]: heistMethod,
  };

  const prevVarTree = state.varTree || {};
  const prevWorld = prevVarTree.世界 || {};
  const prevLog = Array.isArray(prevWorld.事件录) ? prevWorld.事件录 : [];
  const eventEntry = {
    id: DUODUO_HEIST_EVENT_ID,
    questId: DUODUO_STAGE2_QUEST_ID,
    title: "十里红妆·抢婚",
    companionId: DUODUO_COMPANION_ID,
    companionName: DUODUO_COMPANION_NAME,
    heistMethod,
    district: state.district || "锦官城",
    time: Number.isFinite(state.time) ? state.time : 0,
  };
  const nextLog = [
    ...prevLog.filter((entry) => entry?.id !== DUODUO_HEIST_EVENT_ID),
    eventEntry,
  ];
  const nextVarTree = {
    ...prevVarTree,
    世界: {
      ...prevWorld,
      事件录: nextLog,
    },
  };

  return {
    questId: DUODUO_STAGE2_QUEST_ID,
    heistMethod,
    flags: nextFlags,
    varTree: nextVarTree,
    eventEntry,
  };
}

// 第三段《雪山瑶池·心心相印》资格校验：一、二段全部完成 + 好感 ≥ 85 + 信任 ≥ 80
export function evaluateDuoduoStage3(state = {}) {
  const quest = EXTENDED_COMPANION_QUEST_BY_ID[DUODUO_STAGE3_QUEST_ID];
  const flags = state.flags || {};
  const reasons = [];

  if (isDuoduoStage3Done(flags, state.varTree)) {
    reasons.push("《雪山瑶池·心心相印》已定情完结");
  }
  if (!isDuoduoStage1Done(flags)) {
    reasons.push("需先完成第一段支线《假地契与少主心》");
  }
  if (!isDuoduoStage2Done(flags)) {
    reasons.push("需先完成第二段支线《十里红妆·抢婚》");
  }
  const favor = readFavor(state);
  if (favor < quest.requiresFavor) {
    reasons.push(`好感不足（需 ≥ ${quest.requiresFavor}）`);
  }
  const trust = readTrust(state.companionState, DUODUO_COMPANION_ID).score;
  if (trust < quest.requiresTrust) {
    reasons.push(`信任不足（需 ≥ ${quest.requiresTrust}）`);
  }

  return { eligible: reasons.length === 0, reasons, quest };
}

// 判定房间是否满足元朵朵第三段浪漫 CG 胜景条件（引用 C11 secludedRomantic + scenicTags 或标准胜景 ID）
export function isDuoduoRomanceScenicRoom(room = null, districtName = "") {
  if (!room) return false;
  if (typeof room === "string") {
    const key = districtName ? `${districtName}:${room}` : room;
    return SCENIC_ID_SET.has(key) || SCENIC_ROOM_NAME_SET.has(room);
  }
  const roomName = room.name || room.roomName || "";
  const scenicId = room.scenicId || (districtName && roomName ? `${districtName}:${roomName}` : "");
  if (room.secludedRomantic === true) {
    const tags = Array.isArray(room.scenicTags) ? room.scenicTags : [];
    if (tags.some((t) => SCENIC_TAG_SET.has(t))) return true;
  }
  if (scenicId && SCENIC_ID_SET.has(scenicId)) return true;
  if (room.secludedRomantic !== false && roomName && SCENIC_ROOM_NAME_SET.has(roomName)) return true;
  return false;
}

// 第三段达标后的自然暗示与心愿条目状态（纯事实结构，不预制对白）
export function getDuoduoRomanceHintState(state = {}) {
  const check = evaluateDuoduoStage3(state);
  const quest = check.quest;
  if (!check.eligible) {
    return {
      eligible: false,
      shouldEmitHint: false,
      wish: null,
      hintFact: null,
      reasons: check.reasons,
    };
  }
  const flags = state.flags || {};
  const alreadySent = hasFlag(flags, DUODUO_HINT_SENT_FLAG);
  const now = Number.isFinite(state.time) ? state.time : 0;
  const eligibleSince = Number.isFinite(state.eligibleSince) ? state.eligibleSince : 0;
  const delayMet = (now - eligibleSince) >= (quest.hintTriggerDelayHours ?? 1);
  return {
    eligible: true,
    shouldEmitHint: !alreadySent && delayMet,
    wish: quest.wishEntry,
    hintFact: {
      companionId: DUODUO_COMPANION_ID,
      companionName: DUODUO_COMPANION_NAME,
      preferredScenicTags: DUODUO_ROMANCE_SCENIC_TAGS,
      canonicalScenicId: "雪山派:瑶池暖泉",
      privateOnly: true,
      excludeFollower: "铁伯",
      flagOnEmit: DUODUO_HINT_SENT_FLAG,
    },
    reasons: [],
  };
}

// 现场亮灯判门：携元朵朵到达 C11 私密胜景时打 duoduo_cg_yaochi_ready 旗标供 C12 播 CG
export function evaluateDuoduoCgTrigger(state = {}) {
  const stage3 = evaluateDuoduoStage3(state);
  const reasons = [...stage3.reasons];
  if (!isDuoduoFollowing(state.companionState)) {
    reasons.push("元朵朵未在当前随行队伍中");
  }
  if (!isDuoduoRomanceScenicRoom(state.room, state.district)) {
    reasons.push("当前地点非含温泉/瀑布/雅间标签的私密胜景");
  }
  const ready = reasons.length === 0;
  const heistMethod = readDuoduoHeistMethod(state);
  return {
    ready,
    cgId: DUODUO_CG_ID,
    flagName: DUODUO_CG_READY_FLAG,
    flagsPatch: ready ? { [DUODUO_CG_READY_FLAG]: true } : {},
    heistMethod,
    wish: stage3.eligible ? stage3.quest.wishEntry : null,
    reasons,
  };
}

// CG 落幕结算：写入 varTree.世界.定情["adv_yuanduoduo"] = { tier: "soulmate", ... }
export function settleDuoduoSoulmate(state = {}) {
  const heistMethod = state.heistMethod && DUODUO_HEIST_METHODS.includes(state.heistMethod)
    ? state.heistMethod
    : readDuoduoHeistMethod(state);
  const roomName = typeof state.room === "string" ? state.room : (state.room?.name || state.room?.roomName || "");
  const sceneAt = state.sceneAt || (state.district && roomName ? `${state.district}:${roomName}` : (roomName || "雪山派:瑶池暖泉"));
  const time = Number.isFinite(state.time) ? state.time : 0;

  const bondRecord = {
    tier: "soulmate",
    label: "心心相印",
    companionId: DUODUO_COMPANION_ID,
    companionName: DUODUO_COMPANION_NAME,
    cgId: DUODUO_CG_ID,
    heistMethod: heistMethod || null,
    sceneAt,
    time,
  };

  const prevFlags = state.flags || {};
  const nextFlags = {
    ...prevFlags,
    [DUODUO_STAGE3_DONE_FLAG]: true,
    [DUODUO_SOULMATE_FLAG]: true,
    [DUODUO_CG_VIEWED_FLAG]: true,
  };
  delete nextFlags[DUODUO_CG_READY_FLAG];

  const prevVarTree = state.varTree || {};
  const prevWorld = prevVarTree.世界 || {};
  const prevBonds = prevWorld.定情 || {};
  const nextVarTree = {
    ...prevVarTree,
    世界: {
      ...prevWorld,
      定情: {
        ...prevBonds,
        [DUODUO_COMPANION_ID]: bondRecord,
      },
    },
  };

  return {
    questId: DUODUO_STAGE3_QUEST_ID,
    bondRecord,
    flags: nextFlags,
    varTree: nextVarTree,
  };
}

// 统一状态快照（供 C10 / C11 / C12 与视图桥接层只读消费）
export function getDuoduoQuestStageStatus(state = {}) {
  const flags = state.flags || {};
  const stage1Done = isDuoduoStage1Done(flags);
  const stage2Done = isDuoduoStage2Done(flags);
  const stage3Done = isDuoduoStage3Done(flags, state.varTree);
  const completedStages = stage3Done ? 3 : stage2Done ? 2 : stage1Done ? 1 : 0;
  const cgCheck = evaluateDuoduoCgTrigger(state);
  return {
    companionId: DUODUO_COMPANION_ID,
    stage1Quest: CORE_COMPANION_QUEST_BY_ID.comp_quest_yuanduoduo,
    stage2Quest: EXTENDED_COMPANION_QUEST_BY_ID[DUODUO_STAGE2_QUEST_ID],
    stage3Quest: EXTENDED_COMPANION_QUEST_BY_ID[DUODUO_STAGE3_QUEST_ID],
    completedStages,
    stage1Done,
    stage2Done,
    stage3Done,
    trueEyeUnlocked: stage1Done,
    trueEyeActive: hasCompanionPerk(state.companionState, flags, DUODUO_TRUE_EYE_PERK_ID),
    effectiveSevenDims: resolveEffectiveSevenDims(DUODUO_COMPANION_ID, flags),
    heistMethod: readDuoduoHeistMethod(state),
    cgReady: cgCheck.ready || hasFlag(flags, DUODUO_CG_READY_FLAG),
    cgId: DUODUO_CG_ID,
    soulmate: stage3Done,
    bondRecord: state.varTree?.世界?.定情?.[DUODUO_COMPANION_ID] || null,
  };
}
