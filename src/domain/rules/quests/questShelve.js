// 暂且放下（新维加斯式「人会等你」）：撞见一件事不想接，选「告辞」「不关我的事」这类
// 带 shelve 的抉择，任务不关、不推进，只记一笔搁置；人留在原处等你。下次进门不重演整段开场，
// 而是写一小段重逢（人物记得你上回怎么走的，态度跟着变），选项重新亮出来，随时可以改主意。
// 真正一刀两断的只有带 final 的「绝话」（点之前要确认）和世界变了（人没了）两种。
import { getCurrentStage } from "./questEngine.js";
import { choiceDisplayLabel } from "./immersionText.js";
import { OPENING_LEDGER, openingKey } from "./sceneBridge.js";

// 此任务当前停在哪一段（未接的任务按首段）
const stageNow = (quest, progress) => (progress ? getCurrentStage(quest, progress) : quest?.stages?.[0]) || null;

// 搁置记录只对记录时那一段有效：推进到下一段后自然失效，不用专门清。
export function shelvedAt(state, quest) {
  const progress = state?.questProgress?.[quest?.id];
  const shelf = progress?.shelved;
  const stage = stageNow(quest, progress);
  if (!shelf || !stage || shelf.stageId !== stage.id) return null;
  if (progress.status && progress.status !== "active") return null;
  return shelf;
}

export function isShelved(state, quest) {
  return !!shelvedAt(state, quest);
}

// 放下这件事的落账：没接过的任务建一份进行中的进度（停在本段），记下搁置；
// 清掉本段「开场写过了」——下次进门由开场通道写重逢（openingMessages 认搁置）。
export function shelveQuestChanges(quest, stage, choice, time) {
  const shelved = {
    stageId: stage.id,
    flag: choice.flag,
    label: choiceDisplayLabel(choice),
    narration: choice.narration || "",
    turn: Number(time) || 0,
  };
  return {
    questProgress: (prev) => {
      const cur = prev?.[quest.id];
      const base = cur || { questId: quest.id, status: "active", progress: 0, currentStageIndex: quest.stages.indexOf(stage), startedAt: Date.now(), completedAt: null };
      return { ...(prev || {}), [quest.id]: { ...base, shelved } };
    },
    varTree: (prev) => {
      const tree = prev || {};
      const ledger = { ...(tree.世界?.[OPENING_LEDGER] || {}) };
      delete ledger[openingKey(quest, stage)];
      return { ...tree, 世界: { ...(tree.世界 || {}), [OPENING_LEDGER]: ledger } };
    },
  };
}

// 一次进门只自动演一段开场：挑最要紧的那件。
// 已在办的（含搁置后回来的）先于没接过的；接在前一件事之后的（任务链）先于单独一件；其余按名录顺序。
export function pickAutoOpening(entries) {
  const pending = (entries || []).filter((e) => e?.awaitingOpening);
  if (!pending.length) return null;
  const rank = (e) => (e.isNewlyGiven ? 2 : 0) + ([].concat(e.quest?.requiresQuestCompleted || []).length ? 0 : 1);
  return pending.reduce((best, e) => (rank(e) < rank(best) ? e : best), pending[0]);
}

export const SHELVE_RULES = "只写玩家这一句和在场的人的反应，写到你转身要走为止；人物不挽留、不说破后面的事，不替玩家改主意。";

export function shelveMessages(quest, stage, choice, bridge = "") {
  const sys = [
    "你是曲措乡的说书人，玩家在一件事跟前选择暂且放下，替这一刻写一小段。",
    `一段，一百二十字以内，白话古文的说书人口吻，玩家一律写「你」，其余人名照抄，句子完整、每个动作都有主语，不用冒号破折号；凡人物开口一律用直角引号「」直接包住原话。${SHELVE_RULES}`,
    "只输出这段正文，不要任何前后缀。",
  ].join("\n");
  const user = [
    `事由：${quest.title}。${stage.description || ""}`,
    bridge,
    `玩家的选择：${choiceDisplayLabel(choice)}。`,
    choice.narration ? `情节要点：${choice.narration}` : "",
    `约束：${SHELVE_RULES}`,
  ].filter(Boolean).join("\n");
  return { sys, user };
}
