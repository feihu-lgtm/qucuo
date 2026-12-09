// COMP-2 特质（Perk）引擎：主角 8 槽装配、随从专属 Perk、companionBonds.js 协同判定与硬顶守卫
import {
  BRANCH_DAILY_PROFIT_CAP,
  COMPANION_PERKS,
  COMPANION_SHARED_PERKS,
  DAILY_POTENTIAL_CAP,
  LEGAL_PERK_EFFECT_KEYS,
  LEGAL_STATUS_SLOTS,
  MAX_EQUIPPED_PERKS,
  PLAYER_PERKS,
  SYNERGY_PERKS,
} from "../../data/character/perks.js";
import { activeCompanion, reserveCompanion } from "../companion/companion.js";
import { readBond } from "../companion/companionBonds.js";
import { getCoreCompanion } from "../companion/coreCompanions.js";

export {
  BRANCH_DAILY_PROFIT_CAP,
  COMPANION_PERKS,
  COMPANION_SHARED_PERKS,
  DAILY_POTENTIAL_CAP,
  LEGAL_PERK_EFFECT_KEYS,
  LEGAL_STATUS_SLOTS,
  MAX_EQUIPPED_PERKS,
  PLAYER_PERKS,
  SYNERGY_PERKS,
};

const LEGAL_KEY_SET = new Set(LEGAL_PERK_EFFECT_KEYS);
const PLAYER_PERK_BY_ID = Object.freeze(Object.fromEntries(PLAYER_PERKS.map((p) => [p.id, p])));

export function createPerkState(unlocked = [], equipped = []) {
  const uniqUnlocked = [...new Set(unlocked.filter((id) => !!PLAYER_PERK_BY_ID[id]))];
  const uniqEquipped = [...new Set(equipped.filter((id) => uniqUnlocked.includes(id)))].slice(0, MAX_EQUIPPED_PERKS);
  return { unlocked: uniqUnlocked, equipped: uniqEquipped };
}

export function unlockPlayerPerk(perkState, perkId) {
  if (!PLAYER_PERK_BY_ID[perkId]) return perkState || createPerkState();
  const base = perkState || createPerkState();
  if (base.unlocked.includes(perkId)) return base;
  return { ...base, unlocked: [...base.unlocked, perkId] };
}

// 装配主角 Perk：未解锁或已达 8 槽上限时原样拒绝（不覆盖旧槽）
export function equipPlayerPerk(perkState, perkId) {
  const base = perkState || createPerkState();
  if (!PLAYER_PERK_BY_ID[perkId] || !base.unlocked.includes(perkId)) return base;
  if (base.equipped.includes(perkId)) return base;
  if (base.equipped.length >= MAX_EQUIPPED_PERKS) return base;
  return { ...base, equipped: [...base.equipped, perkId] };
}

export function unequipPlayerPerk(perkState, perkId) {
  const base = perkState || createPerkState();
  if (!base.equipped.includes(perkId)) return base;
  return { ...base, equipped: base.equipped.filter((id) => id !== perkId) };
}

// 提取在队（active + reserve）核心随从的生效 Perk（基础 + A/B 互斥觉醒）
export function getActiveCompanionPerks(companionState, flags = {}) {
  const members = [activeCompanion(companionState), reserveCompanion(companionState)].filter(Boolean);
  const activeCoreIds = new Set(
    members
      .map((m) => getCoreCompanion(m.key) || getCoreCompanion(m.label) || getCoreCompanion(m.data?.name))
      .filter(Boolean)
      .map((c) => c.id),
  );
  const result = [];
  for (const coreId of activeCoreIds) {
    const owned = COMPANION_PERKS.filter((p) => p.companionId === coreId);
    const base = owned.find((p) => p.tier === "base");
    if (base) result.push(base);
    const branchA = owned.find((p) => p.tier === "branchA");
    const branchB = owned.find((p) => p.tier === "branchB");
    const flagOn = (f) => (Array.isArray(flags) ? flags.includes(f) : !!flags?.[f]);
    if (branchA && flagOn(branchA.requiresFlag)) result.push(branchA);
    else if (branchB && flagOn(branchB.requiresFlag)) result.push(branchB);
    for (const sp of COMPANION_SHARED_PERKS) {
      if (sp.companionId !== coreId) continue;
      const unlocked = (sp.requiresFlag && flagOn(sp.requiresFlag))
        || (Array.isArray(sp.requiresAnyFlags) && sp.requiresAnyFlags.some(flagOn));
      if (unlocked) result.push(sp);
    }
  }
  return result;
}

export function hasCompanionPerk(companionState, flags = {}, perkId) {
  if (!perkId) return false;
  return getActiveCompanionPerks(companionState, flags).some((p) => p.id === perkId);
}

function companionCanonicalName(entry) {
  if (!entry) return null;
  const core = getCoreCompanion(entry.key) || getCoreCompanion(entry.label) || getCoreCompanion(entry.data?.name);
  return core ? core.name : entry.label || entry.data?.name || null;
}

// 协同 Perk 判定：必须「一人在 active、另一人在 reserve」（不要求双人同场），且经 companionBonds.readBond 达默契(50+)
export function getActiveSynergyPerks(companionState) {
  const act = companionCanonicalName(activeCompanion(companionState));
  const res = companionCanonicalName(reserveCompanion(companionState));
  if (!act || !res || act === res) return [];

  const activeSet = new Set([act, res]);
  const activated = [];
  for (const syn of SYNERGY_PERKS) {
    const [a, b] = syn.pair;
    if (!activeSet.has(a) || !activeSet.has(b)) continue;
    const bond = readBond(companionState, a, b);
    if (bond.score < syn.minBondScore) continue;
    const upgraded = bond.score >= syn.upgradeBondScore;
    activated.push({
      ...syn,
      bondTier: bond.tier,
      bondScore: bond.score,
      upgraded,
      activeEffects: upgraded ? syn.upgradedEffects : syn.effects,
    });
  }
  return activated;
}

// 汇总全部生效 Perk 修饰
export function computeActivePerkModifiers({ perkState, companionState, flags } = {}) {
  const equippedIds = (perkState?.equipped || []).slice(0, MAX_EQUIPPED_PERKS);
  const playerPerks = equippedIds.map((id) => PLAYER_PERK_BY_ID[id]).filter(Boolean);
  const compPerks = getActiveCompanionPerks(companionState, flags);
  const synPerks = getActiveSynergyPerks(companionState);

  const totals = {};
  const addEffects = (eff) => {
    for (const [k, v] of Object.entries(eff || {})) {
      if (!LEGAL_KEY_SET.has(k) || !Number.isFinite(v)) continue;
      totals[k] = Number(((totals[k] || 0) + v).toFixed(4));
    }
  };

  for (const p of playerPerks) addEffects(p.effects);
  for (const p of compPerks) addEffects(p.effects);
  for (const p of synPerks) addEffects(p.activeEffects);

  return {
    modifiers: totals,
    activePerkIds: [
      ...playerPerks.map((p) => p.id),
      ...compPerks.map((p) => p.id),
      ...synPerks.map((p) => p.id),
    ],
    synergies: synPerks,
  };
}

// 硬顶守卫：厨武潜能日上限 15、分号四店总日净利上限 120
export function applyDailyPotentialWithCap(basePotential, modifiers = {}) {
  const bonus = Number.isFinite(modifiers.potentialGainBonus) ? modifiers.potentialGainBonus : 0;
  return Math.max(0, Math.min(DAILY_POTENTIAL_CAP, Math.round((basePotential || 0) + bonus)));
}

export function applyBranchProfitWithCap(baseTotalProfit, modifiers = {}) {
  const mul = 1 + (Number.isFinite(modifiers.branchDailyProfitMul) ? modifiers.branchDailyProfitMul : 0);
  return Math.max(0, Math.min(BRANCH_DAILY_PROFIT_CAP, Math.round((baseTotalProfit || 0) * mul)));
}

// COMP-2 自动化强断言校验
export function validateAllPerks() {
  const errors = [];
  const all = [...PLAYER_PERKS, ...COMPANION_PERKS, ...COMPANION_SHARED_PERKS, ...SYNERGY_PERKS];
  const seen = new Set();
  for (const p of all) {
    if (seen.has(p.id)) errors.push(`重复 Perk ID: ${p.id}`);
    seen.add(p.id);
    for (const eff of [p.effects, p.upgradedEffects].filter(Boolean)) {
      for (const k of Object.keys(eff)) {
        if (!LEGAL_KEY_SET.has(k)) errors.push(`Perk ${p.id} 使用了非法修饰键: ${k}`);
      }
    }
  }
  if (PLAYER_PERKS.length !== 24) errors.push(`主角 Perk 应为 24 个，当前 ${PLAYER_PERKS.length}`);
  if (COMPANION_PERKS.length !== 36) errors.push(`随从 Perk 应为 36 个，当前 ${COMPANION_PERKS.length}`);
  if (SYNERGY_PERKS.length !== 6) errors.push(`协同 Perk 应为 6 组，当前 ${SYNERGY_PERKS.length}`);
  for (const syn of SYNERGY_PERKS) {
    if (!syn.requiresActiveAndReserve) errors.push(`协同 Perk ${syn.id} 必须声明 requiresActiveAndReserve=true`);
    if (syn.minBondScore !== 50 || syn.upgradeBondScore !== 80) {
      errors.push(`协同 Perk ${syn.id} 门槛未对齐 companionBonds.js 默契(50)/过命(80)`);
    }
  }
  return errors;
}
