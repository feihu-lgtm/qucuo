// 识招：交过手的对手用过哪些招，记在这个人名下（varTree.角色[名].识招），
// 下次再打，开场就能看清这些招，不必重新「用过才可察看」。
// 只记招式名：同一个人的招谱跨场次 id 可能重排，名字才稳。

export const SEEN_MOVES_KEY = "识招";
const CAP = 16;

// battleLog → Map<人名, Set<招名>>。单挑条目对手是 foeName、招在 npcMove；
// 团战条目看出手者阵营，只记敌方（不记自己和伙伴），落空/没出招的不算见识过。
export function seenMovesFromLog(battleLog, foeName) {
  const out = new Map();
  const add = (name, move) => {
    if (!name || !move) return;
    if (!out.has(name)) out.set(name, new Set());
    out.get(name).add(move);
  };
  for (const e of Array.isArray(battleLog) ? battleLog : []) {
    if (!e || e.skipped || e.itemUse) continue;
    if (e.npcMove?.name) add(foeName, e.npcMove.name);
    if (e.actor?.side === "enemy") add(e.actor.name, e.actor.move?.name);
  }
  return out;
}

export function seenMoveNamesOf(varTree, name) {
  const list = varTree?.角色?.[name]?.[SEEN_MOVES_KEY];
  return new Set(Array.isArray(list) ? list : []);
}

// 并入 varTree：只增不减，每人至多 CAP 招（新见的排后，超出丢最早的）
export function mergeSeenMoves(varTree, seen) {
  if (!seen?.size) return varTree;
  const roles = { ...(varTree?.角色 || {}) };
  let changed = false;
  for (const [name, moves] of seen) {
    const prev = roles[name] || {};
    const old = Array.isArray(prev[SEEN_MOVES_KEY]) ? prev[SEEN_MOVES_KEY] : [];
    const next = [...old, ...[...moves].filter((m) => !old.includes(m))].slice(-CAP);
    if (next.length === old.length) continue;
    roles[name] = { ...prev, [SEEN_MOVES_KEY]: next };
    changed = true;
  }
  return changed ? { ...(varTree || {}), 角色: roles } : varTree;
}
