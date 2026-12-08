// 随从信任的正常游玩增长（PR #967 Review：COMP-1 信任轨只有 adjustTrust 写口、正式游玩无人调用，
// 随从个人支线与邀约永远解不开）。按既有写边界经 adjustTrust 写 companionState：
//   同行一日 +2——当日有随从随你同行（active），每个游戏日每位随从只记一次（世界.随从信任日[随从键] = 日）。
// 从初值 20 起，同行约二十日到 60（多数随从支线的门槛）。纯函数零 AI；不改 COMP-1 的信任分档与上下限。
import { activeCompanion } from "./companion.js";
import { adjustTrust, readTrust } from "./coreCompanions.js";

export const TRUST_TRAVEL_DAILY = 2;
const DAY = 24;

export function companionTrustTick(state) {
  const cs = state?.companionState;
  const active = activeCompanion(cs);
  if (!active?.key) return null;
  const day = Math.floor((Number(state?.time) || 0) / DAY);
  const marks = state?.varTree?.世界?.随从信任日 || {};
  if (marks[active.key] === day) return null;
  const before = readTrust(cs, active.key).score;
  const next = adjustTrust(cs, active.key, TRUST_TRAVEL_DAILY);
  const after = readTrust(next, active.key).score;
  return {
    changes: {
      ...(after !== before ? { companionState: (prev) => adjustTrust(prev, active.key, TRUST_TRAVEL_DAILY) } : {}),
      varTree: (prev) => ({ ...(prev || {}), 世界: { ...(prev?.世界 || {}), 随从信任日: { ...(prev?.世界?.随从信任日 || {}), [active.key]: day } } }),
    },
  };
}

export const companionTrustRule = {
  id: "companion.trust-travel",
  deps: (state) => [Math.floor((Number(state?.time) || 0) / DAY), activeCompanion(state?.companionState)?.key || null],
  run: companionTrustTick,
};
