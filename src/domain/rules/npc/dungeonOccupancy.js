// 副本人物隔离 · 占用锁与副本态判定（X4）
// ============================================================================
// 职责：
//   1. occupancyOf(state) → { [name]: { dungeonId, since } }
//      统一查询当前已被签入副本/会场的人物占用表（供外层防分身、游走暂停、C3 people.here checkedIn 共用）。
//   2. checkInDungeonNpcs / releaseDungeonOccupancy
//      纯函数写/清 varTree.世界.副本占用，不碰游走册位置，离场后人物原地恢复。
//   3. pickLocalWandererNames(wanderRegistry, district, opts)
//      从游走册挑出此刻正好在本据点且未占用的游走侠客，供副本优先就地签入。
//   4. isInDungeonSession(state)
//      判定玩家此刻是否处于副本/会场内，用于静默外层的市井恶行、野外伏击、赴约结算。

/**
 * 归一化读取当前所有处于副本/会场占用锁中的人物。
 * @param {object} state
 * @returns {Record<string, { dungeonId: string, since: number }>}
 */
export function occupancyOf(state) {
  const out = {};
  const ledger = state?.varTree?.世界?.副本占用;
  if (ledger && typeof ledger === "object") {
    for (const [name, entry] of Object.entries(ledger)) {
      if (!name || !entry || typeof entry !== "object" || !entry.dungeonId) continue;
      out[name] = {
        dungeonId: String(entry.dungeonId),
        since: Number.isFinite(entry.since) ? entry.since : 0,
      };
    }
  }
  const active = isInDungeonSession(state) ? state?.dungeonRun?.active : null;
  if (active && typeof active === "object" && Array.isArray(active.adventurers)) {
    const dungeonId = String(active.districtKey || active.id || "dungeon");
    const since = Number.isFinite(active.enteredAt) ? active.enteredAt : (Number(state?.time) || 0);
    for (const adv of active.adventurers) {
      if (!adv?.name || adv.alive === false || adv.recruited) continue;
      if (!out[adv.name]) {
        out[adv.name] = { dungeonId, since };
      }
    }
  }
  return out;
}

/**
 * 判断某名人物此刻是否已被签入副本/会场。
 */
export function isOccupiedInDungeon(state, name) {
  if (!name) return false;
  return Boolean(occupancyOf(state)[name]);
}

/**
 * 判断玩家此刻是否身处副本或会场会话内。
 * 命中时，外层的市井恶行、野外/房间伏击、怀璧截杀、契约催办与约会弹窗一律静默。
 */
export function isInDungeonSession(state) {
  if (!state || typeof state !== "object") return false;
  // 冻结接口：外层静默与活跃地宫占用只认外壳实时接管态 sessionUiStore.dungeonShell，
  // 绝不读存档槽 dungeonRun.active（读档未续探时玩家仍在外层，外层规则不得静默）。
  return Boolean(state.dungeonShell && typeof state.dungeonShell === "object" && state.dungeonShell.id);
}

/**
 * 签入人物到指定副本，写入 varTree.世界.副本占用（不改游走册原位）。
 * @param {object} varTree
 * @param {string} dungeonId
 * @param {string[]} names
 * @param {{ since?: number, district?: string | null }} [opts]
 */
export function checkInDungeonNpcs(varTree, dungeonId, names = [], { since = 0, district = null } = {}) {
  const id = String(dungeonId || "").trim();
  const list = Array.isArray(names) ? names.filter((n) => typeof n === "string" && n.trim()) : [];
  if (!id || !list.length) return varTree || {};
  const prevWorld = varTree?.世界 || {};
  const nextOcc = { ...(prevWorld.副本占用 || {}) };
  const ts = Number.isFinite(since) ? since : 0;
  for (const name of list) {
    nextOcc[name] = {
      dungeonId: id,
      since: ts,
      ...(district ? { district } : {}),
    };
  }
  return {
    ...(varTree || {}),
    世界: {
      ...prevWorld,
      副本占用: nextOcc,
    },
  };
}

/**
 * 离场/散场时释放指定副本的全部占用锁（dungeonId 为空时清空全部）。
 * 不触碰游走册，人物按原位置原地恢复。
 * @param {object} varTree
 * @param {string | null} [dungeonId]
 */
export function releaseDungeonOccupancy(varTree, dungeonId = null) {
  const prevOcc = varTree?.世界?.副本占用;
  if (!prevOcc || typeof prevOcc !== "object") return varTree || {};
  const targetId = dungeonId != null ? String(dungeonId) : null;
  const nextOcc = {};
  let removed = false;
  for (const [name, entry] of Object.entries(prevOcc)) {
    if (targetId == null || entry?.dungeonId === targetId) {
      removed = true;
      continue;
    }
    nextOcc[name] = entry;
  }
  if (!removed) return varTree || {};
  return {
    ...(varTree || {}),
    世界: {
      ...(varTree?.世界 || {}),
      副本占用: nextOcc,
    },
  };
}

/**
 * 从游走册中挑出此刻正好在指定据点、且未被排除/占用的游走侠客名列表，
 * 供副本/会场就地优先签入。
 * @param {Record<string, { at?: string }>} wanderRegistry
 * @param {string} district
 * @param {{ excludedNames?: Iterable<string>, occupied?: Record<string, unknown> }} [opts]
 * @returns {string[]}
 */
export function pickLocalWandererNames(wanderRegistry, district, { excludedNames = [], occupied = {} } = {}) {
  if (!district || !wanderRegistry || typeof wanderRegistry !== "object") return [];
  const excluded = new Set(excludedNames);
  const out = [];
  for (const [name, entry] of Object.entries(wanderRegistry)) {
    if (!name || entry?.at !== district) continue;
    if (excluded.has(name) || occupied[name]) continue;
    out.push(name);
  }
  return out;
}
