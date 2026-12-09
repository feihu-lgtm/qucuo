// COMP-3 十二核心随从个人支线状态机：前置校验、既有分支/hub 反向状态响应、A/B 觉醒写回与互斥守卫
import {
  CORE_COMPANION_QUESTS,
  CORE_COMPANION_QUEST_BY_ID,
} from "../../data/quests/coreCompanionQuests.js";
import { CORE_COMPANION_BY_ID } from "../../data/companion/coreCompanions.js";
import { COMPANION_PERKS } from "../../data/character/perks.js";
import { activeCompanion, reserveCompanion } from "../companion/companion.js";
import { readTrust } from "../companion/coreCompanions.js";

export { CORE_COMPANION_QUESTS, CORE_COMPANION_QUEST_BY_ID };

const hasFlag = (flags, flag) => (Array.isArray(flags) ? flags.includes(flag) : !!flags?.[flag]);

export const companionActFlag = (questId, actIndex) => `${questId}_act_${actIndex + 1}`;
const isQuestCompleted = (questProgress, questId) => {
  const entry = questProgress?.[questId];
  return entry === true || entry === "completed" || entry?.status === "completed";
};

function hasAnyItem(inventory = [], itemName) {
  return (inventory || []).some((it) => (typeof it === "string" ? it : it?.name) === itemName);
}

// 1. 校验某条核心随从支线当前是否可触发
export function evaluateCompanionQuestEligibility(questId, state = {}) {
  const quest = CORE_COMPANION_QUEST_BY_ID[questId];
  if (!quest) return { eligible: false, reasons: [`未知支线: ${questId}`] };

  const reasons = [];
  const flags = state.flags || {};
  const qp = state.questProgress || {};

  // 已完成任一结局不重复触发
  if (hasFlag(flags, quest.outcomes.A.flag) || hasFlag(flags, quest.outcomes.B.flag)) {
    reasons.push("该随从个人支线已完结");
  }

  for (const reqQ of quest.requiresQuestCompleted || []) {
    if (!isQuestCompleted(qp, reqQ)) reasons.push(`需先完成主线/支线: ${reqQ}`);
  }
  for (const reqF of quest.requiresFlags || []) {
    if (!hasFlag(flags, reqF)) reasons.push(`缺少前置标记: ${reqF}`);
  }
  for (const blkF of quest.blockedByFlags || []) {
    if (hasFlag(flags, blkF)) reasons.push(`已被互斥标记拦阻: ${blkF}`);
  }

  if (quest.hubPrerequisite) {
    const hubState = state.hubs?.[quest.hubPrerequisite.hubId];
    if (hubState?.status !== quest.hubPrerequisite.requiredStatus) {
      reasons.push(`局势 ${quest.hubPrerequisite.hubId} 须先进入 ${quest.hubPrerequisite.requiredStatus} 状态`);
    }
  }

  if (quest.requiresAnyItemOrFlag?.length) {
    const ok = quest.requiresAnyItemOrFlag.some((k) => hasFlag(flags, k) || hasAnyItem(state.inventory, k));
    if (!ok) reasons.push(`需持有或见过: ${quest.requiresAnyItemOrFlag.join(" / ")}`);
  }

  if (quest.requiresAnyCondition?.length) {
    const cookRank = state.cookRank ?? 0;
    const branchCount = state.branchCount ?? 0;
    const ok = quest.requiresAnyCondition.some((cond) => {
      if (cond === "cookRank>=3") return cookRank >= 3;
      if (cond === "branchCount>=1") return branchCount >= 1;
      return false;
    });
    if (!ok) reasons.push(`需满足任一条件: ${quest.requiresAnyCondition.join(" 或 ")}`);
  }

  if (Number.isFinite(quest.requiresFavor)) {
    const favor = state.favor?.[quest.companionName] ?? state.favor?.[quest.companionId] ?? 0;
    if (favor < quest.requiresFavor) reasons.push(`好感不足（需 ≥ ${quest.requiresFavor}）`);
  }

  if (Number.isFinite(quest.requiresTrust)) {
    const trust = readTrust(state.companionState, quest.companionId).score;
    if (trust < quest.requiresTrust) reasons.push(`信任不足（需 ≥ ${quest.requiresTrust}）`);
  }

  return { eligible: reasons.length === 0, reasons };
}

// 2. 解析当前世界/主线/hub 状态下的支线开场分支（显式覆盖所有反向状态）
export function resolveCompanionQuestBranch(questId, state = {}) {
  const quest = CORE_COMPANION_QUEST_BY_ID[questId];
  if (!quest) return null;
  const flags = state.flags || {};

  switch (questId) {
    case "comp_quest_longxiyue": {
      if (hasFlag(flags, "quest_wx5_centipede")) {
        return {
          branchId: "lost_crown_centipede",
          startLocation: "雾隐寨外荒庙",
          antagonist: "麻九娘",
          summary: "五仙教赤蜈派胜出、龙汐月已失银冠，于荒庙启程抉择远走或借金蚕旧部反夺银冠。",
        };
      }
      return {
        branchId: "kept_crown_orthodox",
        startLocation: "雾隐寨圣母坛",
        antagonist: "赤蜈旧部残党",
        summary: "龙汐月保冠胜出（quest_wx5_crown/crown_full），安抚赤蜈旧部并定下药蛊新规。",
      };
    }

    case "comp_quest_basang": {
      const res = state.hubs?.langqu_corridor?.resolution || (
        hasFlag(flags, "side_tusi_toll") ? "side_tusi_toll"
          : hasFlag(flags, "side_langqu_outlaw") ? "side_langqu_outlaw"
            : hasFlag(flags, "side_kangba_guild") ? "side_kangba_guild"
              : hasFlag(flags, "ws_langqu_brokered") ? "ws_langqu_brokered"
                : "unknown"
      );
      if (res === "side_tusi_toll") {
        return {
          branchId: "corridor_tusi_toll_backlash",
          hubResolution: res,
          trustDeltaOnStart: -15,
          summary: "玩家曾替土司府押卡立威，巴桑信任骤降，支线转为压下寨内哗变并重建信任。",
        };
      }
      if (res === "side_langqu_outlaw") {
        return {
          branchId: "corridor_outlaw_aftermath",
          hubResolution: res,
          recommendedOutcome: "B",
          summary: "夜掀熊山卡后余波未平，顺势走向《疤面铁血》清算余患。",
        };
      }
      return {
        branchId: "corridor_trade_order",
        hubResolution: res,
        recommendedOutcome: "A",
        summary: "响应康巴马帮强开茶马道或两头搭桥结局，顺势走向《走廊护路旗》规范收编。",
      };
    }

    case "comp_quest_meiduo": {
      const hardline = hasFlag(flags, "yudingtusi_hardline") || hasFlag(flags, "side_tusi_toll");
      return {
        branchId: hardline ? "yudingtusi_hardline_coldwar" : "langqu_zhuoma_pact",
        hasColdWarIntro: hardline,
        hasWolfPlan: hasFlag(flags, "tusiline_meiduo_wolf_plan"),
        authorityCaravan: "康巴马帮",
        summary: hardline
          ? "因站土司府强硬派，先触发梅朵冷战对质，再接续私放青稞与康巴马帮客卿抉择。"
          : "接续私放青稞给玉泉寨与卓玛草场之约，抉择加入康巴马帮客卿或留府制衡。",
      };
    }

    case "comp_quest_huyanxue": {
      const conservative = hasFlag(flags, "xueshan-1b");
      return {
        branchId: conservative ? "xueshan_1b_conservative" : "xueshan_1a_reform",
        summary: conservative
          ? "雪山派走封闭保守线（1b），支线转为护着呼延雪与苗沧溟对抗严苛戒律。"
          : "雪山派走守正改革线（1a），支线转为清理外逃「冻死骨」。",
      };
    }

    case "comp_quest_yuanduoduo": {
      const partyNames = [
        activeCompanion(state.companionState)?.label,
        reserveCompanion(state.companionState)?.label,
      ].filter(Boolean);
      const yuweiCameo = partyNames.includes("余味");
      return {
        branchId: yuweiCameo ? "duoduo_with_yuwei_expose" : "duoduo_standard",
        yuweiCameo,
        summary: yuweiCameo ? "余味在队自动触发当面拆穿假地契对白。" : "凭包内伪造地契样本追查元家二房。",
      };
    }

    case "comp_quest_chenhufei": {
      const tollEscalated = hasFlag(flags, "sit_corridor_toll");
      return {
        branchId: tollEscalated ? "corridor_toll_escalated" : "standard_escort",
        extraEscortDifficulty: tollEscalated,
        summary: tollEscalated ? "走廊私税加码，官道护镖叠加难度与额外台词。" : "沿天都镇—打箭炉官道追查长风血镖旧案。",
      };
    }

    default:
      return {
        branchId: "standard",
        summary: `${quest.companionName}个人支线《${quest.title}》标准开场。`,
      };
  }
}

// 3. 结算个人支线 A/B 结局（严格互斥、绝不篡改 langqu_corridor 状态机）
export function completeCompanionQuest(questId, choice, state = {}) {
  const quest = CORE_COMPANION_QUEST_BY_ID[questId];
  if (!quest || (choice !== "A" && choice !== "B")) {
    throw new Error(`无效的支线结算请求: ${questId} / ${choice}`);
  }
  const picked = quest.outcomes[choice];
  const other = quest.outcomes[choice === "A" ? "B" : "A"];
  const nextFlags = { ...(state.flags || {}) };

  // 严格保证 A/B 觉醒旗标互斥
  nextFlags[picked.flag] = true;
  delete nextFlags[other.flag];
  for (const wb of picked.writebacks || []) nextFlags[wb] = true;
  for (const swb of quest.sharedWritebacks || []) nextFlags[swb] = true;

  // 龙汐月失冠线 B 结局（反夺银冠）：与 quest_wx5_end 严格互斥校验并显式写回格局标记
  if (questId === "comp_quest_longxiyue" && choice === "B" && hasFlag(state.flags, "quest_wx5_centipede")) {
    nextFlags.wuxianjiao_crown_reclaimed = true;
    delete nextFlags.quest_wx5_end;
  }

  return {
    questId,
    choice,
    awakenedPerkId: picked.perkId,
    sharedPerkId: quest.sharedPerkId || null,
    flags: nextFlags,
    // 明确只读不篡改走廊 hub 状态机
    hubs: state.hubs ? { ...state.hubs } : undefined,
  };
}

// COMP-3 自动化验收守卫
export function validateCompanionQuests() {
  const errors = [];
  if (CORE_COMPANION_QUESTS.length !== 12) {
    errors.push(`核心随从支线应为 12 条，当前 ${CORE_COMPANION_QUESTS.length}`);
  }
  const perkIds = new Set(COMPANION_PERKS.map((p) => p.id));
  const seenCompanion = new Set();
  for (const q of CORE_COMPANION_QUESTS) {
    if (!CORE_COMPANION_BY_ID[q.companionId]) errors.push(`支线 ${q.id} 指向未知核心随从 ${q.companionId}`);
    if (seenCompanion.has(q.companionId)) errors.push(`随从 ${q.companionId} 存在重复个人支线`);
    seenCompanion.add(q.companionId);
    if (!Array.isArray(q.acts) || q.acts.length < 3) errors.push(`支线 ${q.id} 至少应含 3 幕`);
    for (const side of ["A", "B"]) {
      const out = q.outcomes?.[side];
      if (!out?.flag || !perkIds.has(out.perkId)) errors.push(`支线 ${q.id}.${side} 缺少合法 flag 或觉醒 Perk`);
    }
  }
  return errors;
}

export * from "./duoduoQuestChain.js";
