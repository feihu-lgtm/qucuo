// 任务面红点的签名：每条进行中的任务按「任务 + 当前段」各算一个键，推进一段就换新键、重新亮一次；
// 随从支线按「支线 + 当前幕」同理。键进 activitySeenStore 的已看账，口径同来信未读。
import { QUCUO_QUESTS } from "../domain/data/quests/qucuoQuests.js";
import { companionQuestCardsOf } from "./companionQuestView.js";

// 能否交差：与 features/quest/logic.js 的 commissionReady、commissionItemIndex 同一口径（对账测试见
// commissionQuestFresh.test.js）。这里不 import features：任务面红点挂在右栏，拉进结算模块会把整条文案读取链带进界面包
const QUALITY_ORDER = ["白", "绿", "蓝", "紫", "橙", "红"];
function readyOf(progress, inv = []) {
  const s = progress?.snapshot;
  if (!progress?.active || !s?.radiant) return false;
  if (s.kind === "punish" || s.kind === "spar") return (progress.count || 0) >= 1;
  if (s.kind !== "fetch") return false;
  const need = s.item?.quality ? QUALITY_ORDER.indexOf(s.item.quality) : -1;
  return (inv || []).some((it) => {
    const obj = it && typeof it === "object";
    if ((obj ? it.name : it) !== s.item?.name || (obj && it.equipped)) return false;
    return (obj && it.quality ? QUALITY_ORDER.indexOf(it.quality) : need) >= need;
  });
}

// 手头接着的民间委托：卡片只写事实（谁托的、找谁或要什么、能不能交差），标题是接单时锁进快照的那一个
const commissionFact = (s) => {
  if (s.kind === "punish") return `找${s.target?.name || ""} · 人在${s.target?.district || ""}`;
  if (s.kind === "spar") return `跟${s.target?.name || ""}切磋赢一场 · 人在${s.target?.district || ""}`;
  if (s.kind === "fetch") return `要${s.item?.quality ? `${s.item.quality}品` : ""}「${s.item?.name || ""}」 · ${s.item?.district || ""}「${s.item?.shopName || ""}」有卖`;
  return s.factLine || "";
};
const commissionWait = (s) => (s.kind === "fetch" ? "东西还没到手" : s.kind === "spar" ? "还没赢下这一场" : "人还没打服");

export function commissionCardsOf(questProgress = {}, inv = []) {
  return Object.entries(questProgress || {})
    .filter(([, p]) => p?.active && p?.snapshot?.radiant)
    .map(([id, p]) => {
      const s = p.snapshot;
      const ready = readyOf(p, inv);
      return { id, title: s.title || "", giver: s.giver || "", fact: commissionFact(s), status: ready ? `办妥了，回${s.boardDistrict || "告示栏"}交差` : commissionWait(s), ready };
    });
}

// 民间委托按「接单」「办妥」两个时点各算一个键：接下时亮一次，事情办妥能交差时再亮一次；交差后卡片撤下，键也随之消失
export function questSignatures(questProgress = {}, inv = []) {
  const out = [];
  for (const q of QUCUO_QUESTS) {
    const p = questProgress?.[q.id];
    if (q.stages?.length && p?.status === "active") out.push({ id: q.id, key: `quest:${q.id}:${p.currentStageIndex ?? 0}` });
  }
  for (const cq of companionQuestCardsOf(questProgress)) out.push({ id: cq.id, key: `cquest:${cq.id}:${cq.actIndex}` });
  for (const c of commissionCardsOf(questProgress, inv)) out.push({ id: c.id, key: `rc:${c.id}:${c.ready ? "ready" : "open"}` });
  return out;
}
