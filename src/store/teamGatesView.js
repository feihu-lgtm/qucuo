// BATTLE-3 双打四门与破境的视图与编排（团战界面只经这一层取数，不直连规则层）。
// 锦囊按「正在下令的那一位」算腹余与丹毒；可喂同伴；羹汤在双打里同席，场上两人同饮。
// 抽身取己方在场者身法均值对敌方在场者最高身法；破境全队一排心火、一场一次，可给主角也可给同伴。
import { BATTLE_TUNE } from "../domain/rules/combat/battleTune.js";
import { applySupportToUnit, battleItemKind, listTeamBattleItems } from "../domain/rules/combat/battleItems.js";
import { canTake, satchelEffect, satchelKind, satchelView } from "../domain/rules/combat/satchel.js";
import { rollWithdraw, speedOf, withdrawGate, withdrawMethods, withdrawOdds } from "../domain/rules/combat/withdraw.js";
import { FORMS, eligibleForms, formStats } from "../domain/rules/combat/breakthrough.js";
import { applyMark } from "../domain/rules/combat/statusEffects.js";
import { gameStore } from "./gameStore.js";

export const THROW_LIMIT = 3;

// 锦囊：丹药、膳食两页（只要场上至少一名存活友方可用即可点选喂人），再加暗器一页（每场至多三掷）
export function teamSatchelView(playerInv, usedItems, unitId, { bellyByUnit = {}, doseByUnit = {}, throwsUsed = 0, aliveAllyIds = null } = {}) {
  const view = satchelView(playerInv, usedItems, { bellyUsed: bellyByUnit[unitId] || 0, pillDose: doseByUnit[unitId] || {} });
  const targets = Array.isArray(aliveAllyIds) && aliveAllyIds.length ? aliveAllyIds : [unitId];
  const refineEntries = (entries = []) => entries.map((entry) => {
    if (entry.ok) return entry;
    const altId = targets.find((id) => id !== unitId && canTake(entry.item, {
      bellyUsed: bellyByUnit[id] || 0,
      dose: (doseByUnit[id] || {})[entry.item.name] || 0,
    }).ok);
    if (!altId) return entry;
    const altGate = canTake(entry.item, {
      bellyUsed: bellyByUnit[altId] || 0,
      dose: (doseByUnit[altId] || {})[entry.item.name] || 0,
    });
    return { ...entry, ok: true, reason: "", eff: altGate.eff };
  });
  const tabs = Object.fromEntries(Object.entries(view.tabs).map(([k, list]) => [k, refineEntries(list)]));
  const throws = listTeamBattleItems(playerInv, usedItems)
    .filter((e) => battleItemKind(e.item) === "throw")
    .map(({ item, total }) => ({ item, total, ok: throwsUsed < THROW_LIMIT, reason: throwsUsed < THROW_LIMIT ? "" : "暗器已掷满三次", eff: { kind: "暗器", scale: 1, bellyCost: 0 } }));
  return { ...view, tabs: { ...tabs, ...(throws.length ? { 暗器: throws } : {}) } };
}

// 喂给谁吃：校验受食者的腹余与丹毒（暗器校验全场三掷上限），返回按丹毒折算后的物件副本与要记的账
// 同一回合里主角已下的锦囊单先占上计数，同伴那一步的锦囊与受食者按占用后的余量算（Devin Review：
// 原先两步各按上回合计数，能下出合起来超限的两张单，到结算才卡住）
export function reserveCounters(counters = {}, use = null, actorId = "") {
  if (!use?.item) return counters;
  const eaterId = battleItemKind(use.item) === "throw" ? actorId : (use.targetId || actorId);
  const plan = teamTakePlan(use.item, eaterId, counters);
  if (!plan.ok) return counters;
  const next = { bellyByUnit: { ...(counters.bellyByUnit || {}) }, doseByUnit: { ...(counters.doseByUnit || {}) }, throwsUsed: counters.throwsUsed || 0 };
  if (plan.kind === "暗器") next.throwsUsed += 1;
  else if (plan.kind === "丹药") next.doseByUnit[eaterId] = { ...(next.doseByUnit[eaterId] || {}), [use.item.name]: ((next.doseByUnit[eaterId] || {})[use.item.name] || 0) + 1 };
  else if (plan.bellyCost) next.bellyByUnit[eaterId] = (next.bellyByUnit[eaterId] || 0) + plan.bellyCost;
  return next;
}

export function teamTakePlan(item, eaterId, { bellyByUnit = {}, doseByUnit = {}, throwsUsed = 0 } = {}) {
  if (battleItemKind(item) === "throw") {
    if (throwsUsed >= THROW_LIMIT) return { ok: false, reason: "暗器已掷满三次" };
    return { ok: true, item, kind: "暗器", heartFire: 0 };
  }
  const dose = (doseByUnit[eaterId] || {})[item.name] || 0;
  const gate = canTake(item, { bellyUsed: bellyByUnit[eaterId] || 0, dose });
  if (!gate.ok) return { ok: false, reason: gate.reason };
  const eff = satchelEffect(item, { dose });
  const c = item.consumable || {};
  const scaled = eff.scale === 1 ? item : { ...item, consumable: { ...c, hpRestore: eff.hpRestore, energyRestore: eff.energyRestore } };
  return { ok: true, item: scaled, kind: eff.kind, bellyCost: eff.bellyCost, heartFire: eff.heartFire || 0, shared: eff.kind === "羹汤" };
}

// 同席：羹汤一份，场上另一名己方也得全效
export function shareSoup(allyField, item, eaterId) {
  const other = allyField.find((u) => u.alive && u.id !== eaterId);
  if (!other || satchelKind(item) !== "羹汤") return { allyField, log: null };
  const { unit, facts } = applySupportToUnit(other, item);
  return { allyField: allyField.map((u) => (u.id === other.id ? unit : u)), log: { actor: { id: other.id, name: other.name }, itemUse: { item: `${item.name}（同席）`, target: other.name, facts, kind: "support" } } };
}

// 抽身：己方在场者身法均值对敌方在场者最高身法；切磋作拱手
export function teamWithdrawView({ fightKind, enemies = [], allies = [], foes = [], attempts = 0, usedItems = [], playerInv = [], playerStatus = null }) {
  const gate = withdrawGate({ kind: "spar", fightKind, npc: enemies[0] || {}, statusSlots: playerStatus });
  const alive = allies.filter((u) => u.alive);
  const mine = alive.length ? alive.reduce((s, u) => s + speedOf(u), 0) / alive.length : 1;
  const theirs = Math.max(0.1, ...foes.filter((u) => u.alive).map(speedOf));
  const baseOdds = withdrawOdds({ mySpeed: mine, foeSpeed: theirs, attempts: attempts + 1, lethal: fightKind === "lethal" });
  const hasMount = Boolean(gameStore.getState().companionState?.pearl?.active) || alive.some((u) => /珍珠/.test(u.name || ""));
  const methods = gate.allowed && gate.label === "抽身" ? withdrawMethods({ baseOdds, inv: playerInv, usedItems, hasMount, lethal: fightKind === "lethal" }) : [];
  return { ...gate, baseOdds, methods, attempts };
}
export const rollTeamWithdraw = rollWithdraw;

// 心火（全队一排）：己方气血共掉了几成、命中、守住；膳食另添
export function teamHeartGain({ before = [], after = [], turnLog = [], allyIds = [], food = 0 }) {
  const maxSum = before.reduce((s, u) => s + (u.hp?.[1] || 0), 0) || 1;
  const lost = before.reduce((s, u) => s + Math.max(0, (u.hp?.[0] || 0) - ((after.find((a) => a.id === u.id)?.hp?.[0]) ?? 0)), 0);
  let g = Math.floor((lost / maxSum) * 100) * BATTLE_TUNE.heartFirePerHpPct + food;
  for (const e of turnLog) {
    if (!e?.actor || !allyIds.includes(e.actor.id) || e.skipped || !e.result) continue;
    if (e.result.damageToB > 0) g += BATTLE_TUNE.heartFireHit;
    if (e.result.counterSuccessA && e.actor.move?.type === "防御") g += BATTLE_TUNE.heartFireBlock;
  }
  return g;
}

// 谁能破境：主角常开；同伴好感或羁绊到八十
export function teamFormOptions(allies = []) {
  const vt = gameStore.getState().varTree || {};
  const out = [];
  for (const u of allies) {
    if (!u?.alive || u.tempAlly) continue;
    const isPlayer = u.id === "player";
    if (!isPlayer && (Number(vt?.角色?.[u.name]?.好感度) || 0) < BATTLE_TUNE.partnerBreakAffection) continue;
    for (const f of eligibleForms(u)) out.push({ ...FORMS[f], id: `${u.id}:${f}`, name: `${FORMS[f].name} · ${isPlayer ? "你" : u.name}` });
  }
  return out;
}

// 入相：改写那一位的攻击与真气上限；气脉相通——场上己方真气补满
export function applyTeamBreak(allies, unitId, form) {
  const fs = formStats(form);
  return allies.map((u) => {
    if (!u.alive) return u;
    const cap = u.id === unitId ? Math.max(u.energy?.[1] || 10, fs.energyCap) : (u.energy?.[1] || 10);
    const next = { ...u, energy: [cap, cap] };
    if (u.id === unitId) next.baseAtk = Math.round((u.baseAtk || 0) * fs.atkMul);
    return next;
  });
}

// 护体罡气：独立挂在 unit.shield 上，由引擎在扣血点独立扣减，不垫高 hp[1]（避免污染毒伤比例与同回合回血分摊）
export function shieldPre(allies, unitId, shield) {
  if (!shield) return allies;
  return allies.map((u) => (u.id === unitId && u.alive ? { ...u, shield } : u));
}
export function shieldPost(allies, unitId, shield) {
  if (!shield) return { allies, shield: 0 };
  let left = shield;
  const out = allies.map((u) => {
    if (u.id !== unitId) return u;
    left = Math.max(0, Number(u.shield) || 0);
    const { shield: _s, ...rest } = u;
    return rest;
  });
  return { allies: out, shield: left };
}

// 止水罩全场：敌方在场者各积一层沉疴
export function stillWaterTick(foes) {
  return foes.map((u) => (u.alive ? { ...u, statusSlots: applyMark(u.statusSlots || { control: null, drain: null, mark: null }, "沉疴", 1, BATTLE_TUNE.chenKeMax) } : u));
}
