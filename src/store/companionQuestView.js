// 任务栏里的随从个人支线（COMP-3，PR #967 Review：任务栏只列普通任务表，已接的随从支线看不见）。
// 只读：questProgress 里进行中的随从支线 → { id, title, companionName, act, actIndex, actCount }。
import { CORE_COMPANION_QUEST_BY_ID } from "../domain/data/quests/coreCompanionQuests.js";

export function companionQuestCardsOf(questProgress) {
  return Object.entries(questProgress || {})
    .filter(([id, p]) => CORE_COMPANION_QUEST_BY_ID[id] && p?.status === "active")
    .map(([id, p]) => {
      const q = CORE_COMPANION_QUEST_BY_ID[id];
      const acts = Array.isArray(q.acts) ? q.acts : [];
      const idx = Math.min(p.currentStageIndex ?? 0, Math.max(0, acts.length - 1));
      return { id, title: q.title, companionName: q.companionName, act: acts[idx] || "", actIndex: idx + 1, actCount: acts.length };
    });
}
