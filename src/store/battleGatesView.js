// BATTLE-3 四门的视图与动作编排：单挑界面只经这一层取数（界面不直连 domain/rules，ratchet 红线）。
// 锦囊：丹药、膳食两页签，每件带效果预估与能否吃；抽身：门名（抽身或拱手）、能否退、成算与诸法。
import { BATTLE_TUNE } from "../domain/rules/combat/battleTune.js";
import { MOVE_TYPE } from "../domain/rules/combat/moveTypes.js";
import { canTake, satchelView } from "../domain/rules/combat/satchel.js";
import { rollWithdraw, selfMod, speedOf, withdrawGate, withdrawMethods, withdrawOdds } from "../domain/rules/combat/withdraw.js";
import { seededRand } from "../utils/seededRandom.js";
import { gameStore } from "./gameStore.js";
export {
  FORMS, absorbDamage, addHeartFire, eligibleForms, enterForm, formMove, formStats, heartFireFull, heartFireGain,
  jingHong, npcBreakStep, npcForm, startingHeartFire,
} from "../domain/rules/combat/breakthrough.js";
export const STILL_WATER_MAX_STACKS = BATTLE_TUNE.chenKeMax;

export const BACK_EXPOSED_MUL = BATTLE_TUNE.backExposedMul;

export const fightKindOfNpc = (npc) => (npc?.lethal ? "lethal" : npc?.forcedHostile || (npc?.hostile && !npc?.spar) ? "hostile" : "spar");

// 一个什么也不做的空招：服丹进膳、抽身未成的这一回合都出它，对方照常出手。
// noEquipEffects 阻止把铁网僧袍反弹等招式级装备特效混进空招，同时保留被动护甲防御与免控/复活。
export function idleMove(name) {
  return { id: "__idle", name, type: MOVE_TYPE.STATUS, fromItem: true, noEquipEffects: true, energyCost: 0, baseDamageMultiplier: 0 };
}

function isPearlNpc(npc) {
  return Boolean(npc && (npc.name === "珍珠" || npc.name === "夏明珠" || npc.id === "companion_pearl"));
}

export function battleGatesView({ npc, playerChar, kind = "spar", playerInv, usedItems = [], bellyUsed = 0, pillDose = {}, playerHp, playerStatus, withdrawAttempts = 0, hasMount: hasMountOverride } = {}) {
  const satchel = satchelView(playerInv, usedItems, { bellyUsed, pillDose });
  const fightKind = fightKindOfNpc(npc);
  const gate = withdrawGate({ kind, fightKind, npc, statusSlots: playerStatus });
  const baseOdds = withdrawOdds({
    mySpeed: speedOf(playerChar), foeSpeed: speedOf(npc), attempts: withdrawAttempts + 1,
    lethal: fightKind === "lethal", mod: selfMod(playerHp),
  });
  // 单挑屏只有在珍珠未占出战/替补位时才会进入：只要珍珠已认主且未托管、且对手不是珍珠本人，她就能作为坐骑助你策马抽身。
  const pearl = gameStore.getState().companionState?.pearl;
  const hasMount = hasMountOverride !== undefined
    ? Boolean(hasMountOverride)
    : Boolean(pearl?.unlocked && !pearl?.stationed && !isPearlNpc(npc));
  const methods = gate.allowed && gate.label === "抽身" ? withdrawMethods({ baseOdds, inv: playerInv, usedItems, hasMount, lethal: fightKind === "lethal" }) : [];
  return { satchel, withdraw: { ...gate, baseOdds, methods, attempts: withdrawAttempts } };
}

// 吃一件：能否吃、先于招式生效的部分、酒的气乱
export function takeItemPlan(invItem, { bellyUsed = 0, pillDose = {}, round = 0, takenSoFar = 0, frozen = false } = {}) {
  const gate = canTake(invItem, { bellyUsed, dose: pillDose[invItem.name] || 0 });
  if (!gate.ok) return { ok: false, reason: gate.reason };
  const e = gate.eff;
  const energyRestore = frozen ? 0 : e.energyRestore;
  const qiluan = e.qiluanChance > 0 && seededRand(Number(round) || 0, `wine:${invItem.name}:${takenSoFar}`)() < e.qiluanChance;
  const bits = [
    e.hpRestore ? `气血回了${Math.round(e.hpRestore * 100)}%` : "",
    energyRestore ? `真气回了${energyRestore}` : (frozen && e.energyRestore > 0 ? "回气被封，真气未涨" : ""),
    e.dispel ? "身上的异常解了" : "",
    e.scale > 0 && e.scale < 1 ? "丹毒：药效减半" : "",
    qiluan ? "附气乱" : "",
  ].filter(Boolean);
  return {
    ok: true, kind: e.kind, bellyCost: e.bellyCost, armRebirth: e.armRebirth, heartFire: e.heartFire || 0,
    pre: {
      hpRestore: e.hpRestore, energyRestore, dispel: e.dispel, dispelMarks: e.dispelMarks, qiluan,
      note: `${e.kind === "丹药" ? "服" : "食"}「${invItem.name}」${bits.length ? `：${bits.join("，")}` : ""}`,
    },
  };
}

// 抽身一次：拱手直接认输；烟遁必成；抽身而退与策马按成算掷
export function withdrawPlan(withdraw, methodId, { npcName = "", round = 0, attempts = 1 } = {}) {
  if (!withdraw?.allowed) return null;
  if (withdraw.label === "拱手") return { yield: true };
  const method = (withdraw.methods || []).find((m) => m.id === methodId);
  if (!method) return null;
  const success = rollWithdraw({ odds: method.odds, npcName, round, attempts });
  return {
    success, itemName: method.itemName || null, label: method.label,
    shielded: !success && method.id === "mount",
    note: success ? "" : method.id === "mount" ? "策马未成：坐骑替你挨了这一招" : `抽身未成：背后空门，所受伤害 ×${BATTLE_TUNE.backExposedMul}`,
  };
}
