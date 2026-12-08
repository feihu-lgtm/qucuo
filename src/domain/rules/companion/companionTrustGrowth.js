// 随从信任的正常游玩增长（PR #967 Review：COMP-1 信任轨只有 adjustTrust 写口、正式游玩无人调用，
// 随从个人支线与邀约永远解不开）。按既有写边界经 adjustTrust 写 companionState：
//   同行一日 +2——当日随你同行的每位随从（出战 active 与同行替补 reserve；托管 / 自由驻地不算）各记一次，
//   每个游戏日每位随从只记一次（世界.随从信任日[随从键] = 日）；规则依赖含同行名册，召回 / 托管当日即生效。
// 从初值 20 起，同行约二十日到 60（多数随从支线的门槛）。纯函数零 AI；不改 COMP-1 的信任分档与上下限。
import { travelingCompanionKeys } from "./companion.js";
import { adjustTrust, readTrust } from "./coreCompanions.js";

export const TRUST_TRAVEL_DAILY = 2;
const DAY = 24;

export function companionTrustTick(state) {
  const cs = state?.companionState;
  const day = Math.floor((Number(state?.time) || 0) / DAY);
  const marks = state?.varTree?.世界?.随从信任日 || {};
  const due = travelingCompanionKeys(cs).filter((k) => marks[k] !== day);
  if (!due.length) return null;
  const grown = due.filter((k) => readTrust(adjustTrust(cs, k, TRUST_TRAVEL_DAILY), k).score !== readTrust(cs, k).score);
  return {
    changes: {
      ...(grown.length ? { companionState: (prev) => grown.reduce((acc, k) => adjustTrust(acc, k, TRUST_TRAVEL_DAILY), prev) } : {}),
      varTree: (prev) => ({
        ...(prev || {}),
        世界: { ...(prev?.世界 || {}), 随从信任日: { ...(prev?.世界?.随从信任日 || {}), ...Object.fromEntries(due.map((k) => [k, day])) } },
      }),
    },
  };
}

export const companionTrustRule = {
  id: "companion.trust-travel",
  deps: (state) => [Math.floor((Number(state?.time) || 0) / DAY), travelingCompanionKeys(state?.companionState).join("|")],
  run: companionTrustTick,
};
