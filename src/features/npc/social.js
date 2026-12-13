// NPC 社交动作：认出 / 端详 / 搭话。
// 从 logic.js 按动作分组拆出——这组只管"靠近与认识"，不涉及财物或学艺。
import { potWord } from "../../domain/rules/combat/martialScale.js";
import { errandDeliveryResult } from "../../domain/rules/letters/rendezvousAgenda.js";
import { completeCommissionDebt } from "../quest/logic.js";
import { tierNameOf } from "../../domain/data/items/tierNames.js";
import { markNpcAsKnown as markNpcKnown, markNpcAsLooked } from "../../domain/rules/npc/npcAwareness.js";
import { bar } from "../../utils/mudHelpers.js";
import { ESCORT_QUESTS } from "../../domain/data/quests/escortQuests.js";
import { recordNpcAttempt } from "./anger.js";
import { add, updateField } from "../../domain/rules/state/applyWrite.js";
import { questPlaceDistrict } from "../../domain/rules/quests/questPlace.js";
import { grantFactionRep } from "../../domain/rules/economy/factionRep.js";

export function recognizeNpc(_state, npc) {
  if (!npc?.name) return {};
  return { changes: { varTree: (prev) => markNpcKnown(prev || {}, npc.name) } };
}

export function lookNpc(_state, npc) {
  if (!npc) return { logs: [{ t: "err", text: "  此地没有这位人物。" }] };
  const extraReplies = [];
  if (npc.combatStats?.hp) {
    const [hp, maxHp] = npc.combatStats.hp;
    extraReplies.push({ t: "stat", text: `  ${npc.name} 气血 ${bar(hp, maxHp, 10)} ${hp}/${maxHp}` });
  }
  if (typeof npc.levelCap === "number") {
    extraReplies.push({ t: "stat", text: `  ${npc.name} 品阶 ${tierNameOf("person", npc.levelCap)}` });
  }
  return {
    changes: { varTree: (prev) => markNpcAsLooked(markNpcKnown(prev || {}, npc.name), npc.name) },
    extraReplies,
  };
}

export function talkToNpc(state, npc, { now = Date.now() } = {}) {
  if (!npc) return { logs: [{ t: "err", text: "  此地没有这位人物。" }] };
  const result = { changes: { varTree: (prev) => recordNpcAttempt(prev, npc.name, { kind: "talk", detail: "", time: now }) } };
  const roomName = state.room?.name;
  const flags = state.flags || [];
  const activeEscort = ESCORT_QUESTS.find((quest) => (
    state.questProgress?.[quest.id]?.active
    && quest.targetNpc === npc.name
    && questPlaceDistrict(quest.targetLocation) === roomName
    && !flags.includes(quest.daily
      ? `${quest.daily}${Math.floor((state.time || 0) / 24)}`
      : `quest_done_${quest.id}`)
  ));
  if (activeEscort) {
    const doneFlag = activeEscort.daily
      ? `${activeEscort.daily}${Math.floor((state.time || 0) / 24)}`
      : `quest_done_${activeEscort.id}`;
    const recordTalk = result.changes.varTree;
    result.changes = {
      ...result.changes,
      questProgress: (prev) => ({ ...prev, [activeEscort.id]: { active: false } }),
      flags: (prev) => [...prev, doneFlag],
      char: updateField("char", add("char.money", activeEscort.reward)),
      pot: (prev) => prev + 10,
      varTree: (prev) => {
        // 保留上面 recordNpcAttempt 的搭话记录，再叠势力声誉（走死对头联动）。
        let next = typeof recordTalk === "function" ? recordTalk(prev) : prev;
        if (activeEscort.factionRep) next = grantFactionRep(next, activeEscort.factionRep).varTree;
        return next;
      },
    };
    result.logs = [
      { t: "sys", text: `  你找到了${npc.name}，交出货物，护镖任务「${activeEscort.title}」圆满完成！` },
      { t: "item", text: `  💰 报酬 ${activeEscort.reward} 两 · ${potWord()} +10` },
      ...(activeEscort.factionRep
        ? Object.entries(activeEscort.factionRep).map(([faction, rep]) => ({ t: "affection", text: `  ✦ ${faction}声誉 +${rep}` }))
        : []),
    ];
    result.completedEscort = true;
    return result;
  }
  // 民间委托收账（和平催讨路径）：当面与欠债人对话即追回欠账置 count=1（Devin Review #996）
  const activeDebtId = Object.keys(state.questProgress || {}).find((cid) => {
    const p = state.questProgress?.[cid];
    const s = p?.snapshot;
    return p?.active && s?.radiant && s.kind === "collect_debt" && (p.count || 0) < 1 && s.target?.name === npc.name;
  });
  if (activeDebtId) {
    const debtRes = completeCommissionDebt(state, activeDebtId);
    if (debtRes?.changes) {
      return {
        ...debtRes,
        changes: { ...debtRes.changes, varTree: result.changes.varTree },
        logs: [{ t: "quest", text: `  ❖ 委托进展：${debtRes.settle}` }],
      };
    }
  }
  // 赴约接下的托付：在收件人据点对他点「对话」即交付领酬
  const delivery = errandDeliveryResult(state, npc);
  if (delivery) {
    const recordTalk = result.changes.varTree;
    return { ...delivery, changes: { ...delivery.changes, varTree: (prev) => delivery.changes.varTree(recordTalk(prev)) } };
  }
  if (npc.cannotSpeak) {
    result.logs = [{
      t: "sys",
      text: `  ${npc.name}歪着头看你，喉间发出低低的声响，却说不出半句人话——它听不懂你的言语，你也无从与它交谈。（它不能说话，但你可以投喂食物，日久或能与它亲近）`,
    }];
    return result;
  }
  result.logs = [{ t: "sys", text: `  你走向${npc.name}，看样子是想说些什么。` }];
  return result;
}
