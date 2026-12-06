// LORE-1 L1-b：借阅抄录真实行动——本人面对持卷 NPC、付真实代价、经 applyResult 落账。
// 抄录只得研读资格事实（varTree.世界.天烹录抄录 ai:false），归属不变、不产生第二个卷册物件。
// AI 只写叙事，失败零状态变化。
import { SCROLL_IDS, tomeLedgerOf } from "../../domain/rules/lore/heavenlyTome.js";
import { tomeCopyFactOf } from "../../domain/rules/lore/tomeArts.js";
import { resolveNpcById } from "../../domain/rules/npc/resolveNpcById.js";

export const TOME_COPY_COST = 30; // 抄录润笔（银两）+ 耗在案前的功夫，真扣

// 找出该 NPC 持有的卷（按归属账本，npc 实名持卷才作数）
export function scrollHeldByNpc(state, npc) {
  const ledger = tomeLedgerOf(state?.varTree);
  return SCROLL_IDS.find((s) => ledger[s]?.holderId === (npc?.id || npc?.name) && ledger[s]?.holderKind === "npc") || null;
}

// copyTomeFromNpc(state, npc) → FeatureResult（changes/logs）或 blocked
export function copyTomeFromNpc(state, npc) {
  if (!npc?.name || !resolveNpcById(npc.id || npc.name)) {
    return { logs: [{ t: "err", text: "  此地没有这位人物。" }], kind: "blocked" };
  }
  const scroll = scrollHeldByNpc(state, npc);
  if (!scroll) {
    return { logs: [{ t: "sys", text: `  ${npc.name}身上没有可抄的卷册。` }], kind: "blocked" };
  }
  if ((state.inv || []).some((it) => it?.scrollId === scroll)) {
    return { logs: [{ t: "sys", text: "  卷已在你手中，何须再抄。" }], kind: "blocked" };
  }
  if (tomeCopyFactOf(state, scroll)) {
    return { logs: [{ t: "sys", text: "  这卷你已经抄录过了，字字都在心里。" }], kind: "blocked" };
  }
  const money = state.char?.money || 0;
  if (money < TOME_COPY_COST) {
    return { logs: [{ t: "sys", text: `  抄卷要备纸墨润笔${TOME_COPY_COST}两，你囊中羞涩。` }], kind: "blocked" };
  }
  const day = Math.floor((state.time?.totalHours ?? state.time?.hours ?? 0) / 24) || state.day || 0;
  const scrollName = { shu: "《天烹录·蜀卷》", zang: "《天烹录·藏卷》", dian: "《天烹录·滇卷》" }[scroll];
  return {
    changes: {
      char: { ...state.char, money: money - TOME_COPY_COST },
      varTree: (prev) => {
        const next = { ...(prev || {}) };
        next.世界 = { ...(next.世界 || {}) };
        next.世界.天烹录抄录 = { ...(next.世界.天烹录抄录 || {}), [scroll]: { from: npc.name, day } };
        return next;
      },
    },
    logs: [
      { t: "cmd", text: `> 借阅抄录 ${npc.name}` },
      { t: "desc", text: `  ${npc.name}取出${scrollName}许你抄录。你闭门谢客数日逐字誊抄，卷册原样奉还——归属未动，妙义已录。` },
      { t: "stat", text: `  银两 ${money} → ${money - TOME_COPY_COST}` },
    ],
    kind: "copied",
  };
}
