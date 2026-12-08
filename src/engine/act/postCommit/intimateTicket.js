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
