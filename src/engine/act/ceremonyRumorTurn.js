// 回合末的盛事风声判定（后台、不阻塞回合）：正文里若有人开口提起玩家还不知道的盛事，
// 由小模型判定、对名单校验后记进 varTree.世界.盛事知悉（via「风声」），行程随之列出这一场。
// 只在玩家填好小模型渠道或开了双调用时跑（不平白给主模型加调用）；调用失败、被内容审核拦下、
// 回合已回滚，一律静默跳过——风声丢一轮不碍事。
import { applyRumorMentions, rumorCandidates } from "../../domain/rules/festival/ceremonyRumor.js";
import { smallChannelReady } from "../../content/smallChannel.js";
import { withAI } from "../ports/withAI.js";
import { bindTurnAi, createWebAi } from "../ports/ai.js";

export async function runCeremonyRumorAfterTurn({ ctx = {}, turn = {}, trace } = {}) {
  try {
    const apiCfg = ctx.apiCfg;
    if (!apiCfg || !(smallChannelReady(apiCfg) || apiCfg.extractionEnabled)) return null;
    const narration = typeof turn.narrativeText === "string" ? turn.narrativeText.slice(0, 2000) : "";
    const state = ctx.getGameState?.();
    if (!narration.trim() || !state) return null;
    const candidates = rumorCandidates(state.varTree, narration);
    if (!candidates.length) return null;
    const ai = ctx.ai || createWebAi();
    const res = await withAI("ceremony.rumor", { narration, candidates }, {
      ai: trace ? bindTurnAi(ai, trace) : ai, apiCfg, throwOnError: false,
    });
    if (ctx.isStale?.()) return null;
    const mentions = res?.ok ? res.data?.mentions || [] : [];
    if (mentions.length) {
      const setVarTree = typeof ctx.setVarTree === "function" ? ctx.setVarTree : ctx.gameActions?.setVarTreeState;
      const time = ctx.getGameState?.()?.time ?? state.time;
      setVarTree?.((prev) => applyRumorMentions(prev, mentions, time));
    }
    return mentions;
  } catch {
    return null;
  }
}
