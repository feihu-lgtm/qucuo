// COMP-1 十二核心随从规则模块：信任轨读写、合法招式解析、己方 FIELD_MAX 截断守卫与自检断言
import {
  CORE_COMPANIONS,
  CORE_COMPANION_BY_ID,
  CORE_COMPANION_BY_NAME,
  TRUST_DEFAULTS,
  TRUST_TIERS,
} from "../../data/companion/coreCompanions.js";
import { SPECIAL_KEYS } from "../../data/character/specialKeys.js";
import { MOVE_ARCHETYPES, resolveArchetype } from "../combat/moveArchetypes.js";
import { FIELD_MAX } from "../combat/gauntlet.js";

const REQUIRED_SLOTS = Object.freeze(["攻击", "防御", "状态", "回气"]);
const LEGAL_ARCHETYPES = new Set(Object.keys(MOVE_ARCHETYPES));

const CORE_BY_COMPANION_KEY = Object.freeze(
  Object.fromEntries(CORE_COMPANIONS.filter((c) => c.companionKey).map((c) => [c.companionKey, c])),
);

// 解析核心随从当前生效七维（如元朵朵完成第一段《假地契与少主心》后解锁真少主态，智谋 3 → 7）
export function resolveEffectiveSevenDims(idOrName, flags = {}) {
  const core = getCoreCompanion(idOrName);
  if (!core) return null;
  const hasAwakened = Array.isArray(flags) ? flags.includes(core.awakenedFlag) : !!flags?.[core.awakenedFlag];
  if (core.awakenedSevenDims && core.awakenedFlag && hasAwakened) {
    return { ...core.awakenedSevenDims };
  }
  return core.sevenDims ? { ...core.sevenDims } : null;
}

export function getCoreCompanion(idOrName) {
  if (!idOrName || typeof idOrName !== "string") return null;
  if (CORE_COMPANION_BY_ID[idOrName]) return CORE_COMPANION_BY_ID[idOrName];
  if (CORE_BY_COMPANION_KEY[idOrName]) return CORE_BY_COMPANION_KEY[idOrName];
  if (CORE_COMPANION_BY_NAME[idOrName]) return CORE_COMPANION_BY_NAME[idOrName];
  const stripped = idOrName.startsWith("imported_") ? idOrName.slice("imported_".length) : idOrName;
  return CORE_COMPANION_BY_NAME[stripped] || null;
}

function resolveTrustKey(companionState, keyOrName) {
  if (!keyOrName) return null;
  if (companionState?.[keyOrName]) return keyOrName;
  const core = getCoreCompanion(keyOrName);
  if (!core) return null;
  if (core.companionKey && companionState?.[core.companionKey]) return core.companionKey;
  const importedKey = `imported_${core.name}`;
  if (companionState?.[importedKey]) return importedKey;
  return core.companionKey || importedKey;
}

export function clampTrust(value) {
  const n = Number.isFinite(value) ? Math.round(value) : TRUST_DEFAULTS.initial;
  return Math.max(TRUST_DEFAULTS.min, Math.min(TRUST_DEFAULTS.max, n));
}

export function trustTierOf(score) {
  const s = clampTrust(score);
  return TRUST_TIERS.find((t) => s >= t.min && s <= t.max) || TRUST_TIERS[0];
}

export function readTrust(companionState, keyOrName) {
  const key = resolveTrustKey(companionState, keyOrName);
  const core = getCoreCompanion(keyOrName);
  const entry = key ? companionState?.[key] : null;
  const fallback = core?.trust?.initial ?? TRUST_DEFAULTS.initial;
  const score = Number.isFinite(entry?.trust) ? clampTrust(entry.trust) : fallback;
  return { score, tier: trustTierOf(score) };
}

export function adjustTrust(companionState, keyOrName, delta = 0) {
  const key = resolveTrustKey(companionState, keyOrName);
  if (!key || !companionState?.[key]) return companionState;
  const current = readTrust(companionState, key).score;
  const nextScore = clampTrust(current + delta);
  if (companionState[key].trust === nextScore) return companionState;
  return {
    ...companionState,
    [key]: { ...companionState[key], trust: nextScore },
  };
}

// 将核心随从的四槽招式严格解析为 MOVE_ARCHETYPES 合法战斗招式数组
export function resolveCoreMoveset(idOrName, levelCapOverride) {
  const core = getCoreCompanion(idOrName);
  if (!core) return null;
  const cap = Number.isFinite(levelCapOverride) ? levelCapOverride : core.levelCap;
  return REQUIRED_SLOTS.map((slot) => {
    const spec = core.kungfu?.moves?.[slot];
    if (!spec) throw new Error(`${core.name} 缺少招式槽位：${slot}`);
    if (!LEGAL_ARCHETYPES.has(spec.archetype)) {
      throw new Error(`${core.name} 招式「${spec.name}」使用了非法原型：${spec.archetype}`);
    }
    const resolved = resolveArchetype(spec.archetype, cap);
    if (!resolved) throw new Error(`${core.name} 无法解析原型：${spec.archetype}`);
    return {
      id: `${core.id}_${slot}`,
      slot,
      name: spec.name,
      archetype: spec.archetype,
      desc: spec.desc,
      ...resolved,
    };
  });
}

// 统一己方场上人数守卫：场上恒 ≤ FIELD_MAX（主角 + 1 出战位），溢出顺延进替补队列
export function enforceAllyFieldMax(playerUnit, allyUnits = [], fieldMax = FIELD_MAX) {
  const all = [playerUnit, ...allyUnits.filter(Boolean)];
  const cap = Math.max(1, Number.isFinite(fieldMax) ? fieldMax : FIELD_MAX);
  return {
    field: all.slice(0, cap),
    queue: all.slice(cap),
  };
}

// COMP-1 自动化验收守卫：返回问题数组（空数组即全部通过）
export function validateCoreCompanions() {
  const errors = [];
  if (CORE_COMPANIONS.length !== 12) {
    errors.push(`核心随从总数应为 12，当前为 ${CORE_COMPANIONS.length}`);
  }
  const seenIds = new Set();
  const seenNames = new Set();
  for (const c of CORE_COMPANIONS) {
    if (seenIds.has(c.id)) errors.push(`重复 id: ${c.id}`);
    if (seenNames.has(c.name)) errors.push(`重复 name: ${c.name}`);
    seenIds.add(c.id);
    seenNames.add(c.name);

    // 七维严格对齐 SPECIAL_KEYS
    const dimKeys = Object.keys(c.sevenDims || {});
    if (dimKeys.length !== SPECIAL_KEYS.length || SPECIAL_KEYS.some((k) => !Number.isInteger(c.sevenDims?.[k]) || c.sevenDims[k] < 1 || c.sevenDims[k] > 10)) {
      errors.push(`${c.name} 七维不符合 SPECIAL_KEYS 1..10 整数约束`);
    }

    // 四槽招式严格映射到 9 种合法 MOVE_ARCHETYPES
    for (const slot of REQUIRED_SLOTS) {
      const mv = c.kungfu?.moves?.[slot];
      if (!mv) {
        errors.push(`${c.name} 缺少 ${slot} 槽招式`);
        continue;
      }
      if (!LEGAL_ARCHETYPES.has(mv.archetype)) {
        errors.push(`${c.name}.${slot}(${mv.name}) 原型 ${mv.archetype} 非法`);
      }
      if (!resolveArchetype(mv.archetype, c.levelCap)) {
        errors.push(`${c.name}.${slot}(${mv.name}) resolveArchetype 返回空`);
      }
    }
  }
  return errors;
}
