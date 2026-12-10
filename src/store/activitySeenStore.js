// 「新活动」红点的已看账，口径同来信未读：没点开过的副本、盛事、任务新进展打一粒朱砂，点开即消。
// 只是界面提示，不进存档、不改游戏状态：存在 localStorage `qucuo.activitySeen.v1`（一串键），
// 读写全部 try 兜底（node 测试、无痕模式、配额满时静默退回空账，红点照常算，只是不跨刷新记住）。
// 键的口径：副本 `dungeon:<dungeonId>`，盛事 `ceremony:<场次 id>`，任务 `quest:<id>:<段序>`，随从支线 `cquest:<id>:<幕序>`。
import { useMemo } from "react";
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { gameStore, useGameStore } from "./gameStore.js";

export const ACTIVITY_SEEN_KEY = "qucuo.activitySeen.v1";
// 只留最近这么多条：盛事场次与任务段序会一直往上长，旧键丢了最多让很久以前的东西再亮一次
export const ACTIVITY_SEEN_CAP = 600;

const defaultStorage = () => { try { return globalThis.localStorage ?? null; } catch { return null; } };

function load(storage) {
  try {
    const raw = storage?.getItem(ACTIVITY_SEEN_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((k) => typeof k === "string" && k) : [];
  } catch {
    return [];
  }
}

function save(storage, keys) {
  try { storage?.setItem(ACTIVITY_SEEN_KEY, JSON.stringify(keys)); } catch { /* 记不住就不记 */ }
}

export function createActivitySeenStore(storage = defaultStorage()) {
  const store = createStore(() => ({ keys: load(storage) }));
  const markSeen = (list) => {
    const current = store.getState().keys;
    const known = new Set(current);
    const fresh = [...new Set((list || []).filter((k) => typeof k === "string" && k && !known.has(k)))];
    if (!fresh.length) return false;
    const next = [...current, ...fresh].slice(-ACTIVITY_SEEN_CAP);
    store.setState({ keys: next });
    save(storage, next);
    return true;
  };
  return { store, markSeen };
}

const shared = createActivitySeenStore();
export const activitySeenStore = shared.store;
// 已看账按局号分开（varTree.世界.局号）：键存成「局号§键」，换一局就不继承上一局看过的东西。
// 老存档没有局号，读写都用不带前缀的键，行为同旧版。
const SCOPE_SEP = "§";
const scopeNow = () => gameStore.getState()?.varTree?.世界?.局号 || "";
export const scopedKeys = (keys, scope) => (keys || []).map((k) => (scope ? `${scope}${SCOPE_SEP}${k}` : k));
export function keysInScope(all, scope) {
  if (!scope) return (all || []).filter((k) => !k.includes(SCOPE_SEP));
  const head = `${scope}${SCOPE_SEP}`;
  return (all || []).filter((k) => k.startsWith(head)).map((k) => k.slice(head.length));
}

export const markActivitySeen = (list) => shared.markSeen(scopedKeys(list, scopeNow()));

export const useSeenKeys = () => {
  const all = useStore(activitySeenStore, (s) => s.keys);
  const scope = useGameStore((s) => s.varTree?.世界?.局号 || "");
  return useMemo(() => keysInScope(all, scope), [all, scope]);
};

/** keys 里还没看过的那些（顺序不变） */
export function unseenKeys(keys, seen) {
  const known = seen instanceof Set ? seen : new Set(seen || []);
  return (keys || []).filter((k) => !known.has(k));
}
