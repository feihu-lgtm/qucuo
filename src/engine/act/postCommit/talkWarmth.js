// 自然对话也涨好感（主人口径：该加要加）。交谈回合里真正回应你的在场者，
// 本轮若没有别的好感结算（判官人情事实），就按系统口径 +1（魅力照常修正）；
// 生气中的、无好感轨道的（兽、造物）不涨；同一人每日至多 3 次，防刷。
// 路线甲纯函数：返回 { changes: { varTree }, logs } 由 commitRound 统一落盘。
import { systemAffectionDelta, hasNoAffectionTrack } from "../../../domain/rules/state/affection.js";
import { displayNameOf } from "../../../domain/rules/companion/displayName.js";
import { calendarOf } from "../../../domain/rules/time/calendar.js";
import { recentlyStoodUp } from "../../../domain/rules/letters/rendezvousAgenda.js";

export const TALK_WARMTH_DAILY = 3;

export function warmTalkAffection({ isTalk, talkTarget, room, p, derivedRespondedNpcs, judgeVerdict, time = 0, charm = 5, companionState, varTree }) {
  if (!isTalk) return null;
  const present = new Map((room?.npcs || []).map((n) => [n.name, n]));
  const reported = Array.isArray(derivedRespondedNpcs) && derivedRespondedNpcs.length
    ? derivedRespondedNpcs : (Array.isArray(p?.respondedNpcs) ? p.respondedNpcs : []);
  const names = [...new Set([talkTarget, ...reported].filter((n) => typeof n === "string" && present.has(n)))];
  const settled = new Set((judgeVerdict?.facts || []).filter((f) => f?.op === "MUTATE_SOCIAL").map((f) => f.npc || f.target));
  const day = calendarOf(time).day;
  const ledger = varTree?.世界?.交谈暖意;
  const counts = ledger?.day === day ? { ...(ledger.counts || {}) } : {};
  const winners = names.filter((name) => !settled.has(name)
    && !hasNoAffectionTrack(present.get(name))
    && !varTree?.角色?.[name]?.生气状态?.active
    // 近两日真被你放了鸽子的人，正埋怨着，聊几句不该涨好感
    && !recentlyStoodUp(varTree, name, time)
    && (counts[name] || 0) < TALK_WARMTH_DAILY);
  if (!winners.length) return null;
  let tree = varTree || {};
  const logs = [];
  for (const name of winners) {
    const res = systemAffectionDelta(tree, name, 1, { charm, time });
    if (res.delta > 0) {
      tree = res.tree;
      counts[name] = (counts[name] || 0) + 1;
      logs.push({ t: "affection", text: `  💗 ${displayNameOf(companionState, name)} 好感度 +${res.delta}（${res.before} → ${res.before + res.delta}）` });
    }
  }
  if (!logs.length) return null;
  const applied = Object.keys(counts).filter((name) => winners.includes(name));
  return {
    // 落盘时在最新的 varTree 上重算，不拿预览快照整棵覆盖（同一回合别处的写入不被冲掉）
    changes: {
      varTree: (prev) => {
        let next = prev || {};
        for (const name of applied) next = systemAffectionDelta(next, name, 1, { charm, time }).tree;
        return { ...next, 世界: { ...(next.世界 || {}), 交谈暖意: { day, counts } } };
      },
    },
    logs,
  };
}
