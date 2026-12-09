// 任务面红点的签名：每条进行中的任务按「任务 + 当前段」各算一个键，推进一段就换新键、重新亮一次；
// 随从支线按「支线 + 当前幕」同理。键进 activitySeenStore 的已看账，口径同来信未读。
import { QUCUO_QUESTS } from "../domain/data/quests/qucuoQuests.js";
import { companionQuestCardsOf } from "./companionQuestView.js";

export function questSignatures(questProgress = {}) {
  const out = [];
  for (const q of QUCUO_QUESTS) {
    const p = questProgress?.[q.id];
    if (q.stages?.length && p?.status === "active") out.push({ id: q.id, key: `quest:${q.id}:${p.currentStageIndex ?? 0}` });
  }
  for (const cq of companionQuestCardsOf(questProgress)) out.push({ id: cq.id, key: `cquest:${cq.id}:${cq.actIndex}` });
  // 民间委托：接下亮一次；惩戒、切磋打赢了再亮一次（取物要看包里，留给告示栏）
  for (const [id, p] of Object.entries(questProgress || {})) {
    if (!p?.active || !p?.snapshot?.radiant) continue;
    out.push({ id, key: `rc:${id}:${(p.count || 0) >= 1 ? "done" : "open"}` });
  }
  return out;
}
