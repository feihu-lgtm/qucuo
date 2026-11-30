import { buildSnapshot } from "../infra/saves.js";
import { GAME_KEYS, gameStore } from "./gameStore.js";
import { getRngState } from "../utils/rng.js";
import { getRoadEventPending } from "../features/roadevent/pending.js";

const pick = (state, keys) => Object.fromEntries(keys.map((key) => [key, state[key]]));

export function snapshotFromStore(extra) {
  // B14 修：路遇挂起随存档持久化——不属 varTree.世界 键（I15 白名单不动），
  // 作为存档根级会话键随快照走，读档恢复回原位（决议见修复包口径「会话持久化」）。
  return buildSnapshot({ ...pick(gameStore.getState(), GAME_KEYS), ...extra, rngState: getRngState(), roadEventPending: getRoadEventPending() || null });
}
