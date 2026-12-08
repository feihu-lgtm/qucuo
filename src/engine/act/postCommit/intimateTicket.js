// ── 「女眷一次卡·不可拒绝」焚卡：resolveIntent 判凭卡强开后记 plan.intimateTicket，
// 回合成功落盘才消耗（失败/回滚不进本链，卡不会被吞）。亮卡提示也挂在这里——
// 焚卡与提示同生死，不留「亮了卡却没烧」的对不上账。
import { INTIMATE_TICKET_NAME } from "../../../domain/rules/npc/goldenEgg.js";
import { intimateTier } from "../../../domain/rules/judge/rules/intimate.js";
import { capHeartLedgerEntries, createHeartLedgerEntry, dedupeHeartLedgerId } from "../../../domain/rules/memory/npcLedger.js";
import { updateField, set, applyWrite } from "../../../domain/rules/state/applyWrite.js";

export function burnIntimateTicket({ intimateTicket }) {
  if (!intimateTicket) return null;
  return {
    logs: [{ t: "sys", text: `  你亮出「${INTIMATE_TICKET_NAME}」，卡片在你指尖燃成一缕金线——这一次，无人能拒。` }],
    changes: {
      // 焚卡 + 亲密烙印（resolveIntent 里凭卡强开没即时标）：同一步落盘，回合才作数。
      inv: updateField("inv", (prev) => {
        const items = prev || [];
        const idx = items.findIndex((i) => (typeof i === "object" && i ? i.name : i) === INTIMATE_TICKET_NAME);
        return set("inv", idx === -1 ? items : [...items.slice(0, idx), ...items.slice(idx + 1)]);
      }),
      varTree: (prev) => applyWrite({ varTree: prev }, set(["角色", intimateTicket, "已亲密"], true)).state.varTree,
      room: (r) => ({ ...r, npcs: (r.npcs || []).map((n) => (n.name === intimateTicket ? { ...n, intimate: true } : n)) }),
    },
  };
}

// 单调用模式（或判官管线未激活时）在 commitRound 内写下本回合真实闺房心账，
// 与双调用判官模式（handleIntimate → materializeFacts）同口径，确保 isPrivateMoment
// 能识别已放行的亲密场景，同时不以持久「已亲密」旗标代替现场判据。
export function recordIntimateScene({ intimateGateInfo, confirmed, judgePipelineActive, time, roomName } = {}) {
  if (judgePipelineActive || !confirmed || !intimateGateInfo?.npc || intimateGateInfo.noAffectionTrack) return null;
  const margin = (Number(intimateGateInfo.affection) || 0) - (Number(intimateGateInfo.threshold) || 0);
  const tier = intimateTier({ ticket: !!intimateGateInfo.ticket, margin });
  const entry = createHeartLedgerEntry({
    tag: tier.ledgerKind,
    summary: tier.reason,
    turn: Number.isFinite(Number(time)) ? Number(time) : 0,
    place: String(roomName || ""),
    witnesses: ["主角", intimateGateInfo.npc],
  });
  if (!entry) return null;
  const npc = intimateGateInfo.npc;
  return {
    changes: {
      varTree: (prev) => {
        const chars = { ...(prev?.角色 || {}) };
        const curChar = chars[npc] && typeof chars[npc] === "object" ? chars[npc] : {};
        const curList = Array.isArray(curChar.心账) ? curChar.心账 : [];
        const nextList = capHeartLedgerEntries([...curList, dedupeHeartLedgerId(entry, curList)]);
        chars[npc] = { ...curChar, 心账: nextList };
        return { ...prev, 角色: chars };
      },
    },
  };
}

// 私密立绘的现场标记：绑定「最近一次已提交的回合」。亲密回合提交时记 世界.私密现场 = { npc, place }，
// 之后任何一次普通提交（闲聊不推进时间、也未必写心账）都把它清空——私密立绘只在亲密回合刚结束时展示，
// 下一回合立即回落普通/情绪立绘。只在需要变化时写（亲密回合记标记、其后首个普通回合清成 null），不每回合翻写。
// 亲密回合的判定：单调用看 intimateSceneConfirmed；双调用只认「判官已执行 + 受控 NPC 与门禁对象一致」
// （judgeIntimateNpc，经 runTurn→finalizeTurn→commitRound 透传），不看 ticket 有无。
export function stampPrivateScene({ intimateGateInfo, confirmed, judgePipelineActive, judgeIntimateNpc, roomName, time, prevWorld } = {}) {
  const gateNpc = intimateGateInfo?.npc || null;
  const npc = judgePipelineActive
    ? (judgeIntimateNpc && judgeIntimateNpc === gateNpc ? judgeIntimateNpc : null)
    : (confirmed ? gateNpc : null);
  // 非亲密回合且当前没有在场标记：什么都不写（不往存档里塞空键）
  if (!npc && !prevWorld?.私密现场) return null;
  const marker = npc ? { npc, place: String(roomName || ""), turn: Number.isFinite(Number(time)) ? Number(time) : 0 } : null;
  return {
    changes: {
      varTree: (prev) => ({ ...prev, 世界: { ...(prev?.世界 || {}), 私密现场: marker } }),
    },
  };
}
