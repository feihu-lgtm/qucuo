// 任务面红点的签名：每条进行中的任务按「任务 + 当前段」各算一个键，推进一段就换新键、重新亮一次；
// 随从支线按「支线 + 当前幕」同理。键进 activitySeenStore 的已看账，口径同来信未读。
import { QUCUO_QUESTS } from "../domain/data/quests/qucuoQuests.js";
import { companionQuestCardsOf } from "./companionQuestView.js";

// 取物单「能交差」要看包里有没有够成色的那件：与 features/quest/logic.js 的 commissionReady 同一口径，
// 这里不 import features（右栏红点不该把结算模块与文案读取链拉进界面包）
const QUALITY_ORDER = ["白", "绿", "蓝", "紫", "橙", "红"];
function commissionDone(p, inv) {
  const s = p.snapshot;
  if (s.kind !== "fetch") return (p.count || 0) >= 1;
  const need = s.item?.quality ? QUALITY_ORDER.indexOf(s.item.quality) : -1;
  return (inv || []).some((it) => {
    const obj = it && typeof it === "object";
    if ((obj ? it.name : it) !== s.item?.name || (obj && it.equipped)) return false;
    return (obj && it.quality ? QUALITY_ORDER.indexOf(it.quality) : need) >= need;
  });
}

export function questSignatures(questProgress = {}, inv = []) {
  const out = [];
  for (const q of QUCUO_QUESTS) {
    const p = questProgress?.[q.id];
    if (q.stages?.length && p?.status === "active") out.push({ id: q.id, key: `quest:${q.id}:${p.currentStageIndex ?? 0}` });
  }
  for (const cq of companionQuestCardsOf(questProgress)) out.push({ id: cq.id, key: `cquest:${cq.id}:${cq.actIndex}` });
  // 民间委托：接下亮一次；办妥能交差时再亮一次——惩戒、切磋打赢了，取物是包里有了够成色的那件
  for (const [id, p] of Object.entries(questProgress || {})) {
    if (!p?.active || !p?.snapshot?.radiant) continue;
    // 「接下」这一键恒在：接单时东西就已在包里、先看到的是「办妥」，之后东西丢了退回未办妥，也不会被当成新动静
    //（Devin Review，PR 1002）
    out.push({ id, key: `rc:${id}:open` });
    if (commissionDone(p, inv)) out.push({ id, key: `rc:${id}:done` });
  }
  return out;
}
