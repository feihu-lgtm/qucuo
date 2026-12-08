// NEGOT-2 L0/L1/L2 分级 AI 调用预算调度器与离线降级协议
import { parseNegotiationTagBlock, resolveNegotiation } from "./negotiation.js";

export const AI_CALL_BUDGET = Object.freeze({
  L0: 0,
  L1: 1,
  L2: 2,
});

export function createNegotiationSession({
  level = "L0",
  sceneId = "negotiation",
  npcId = "npc",
  day = 0,
  dc = 58,
} = {}) {
  const normalizedLevel = Object.prototype.hasOwnProperty.call(AI_CALL_BUDGET, level) ? level : "L0";
  return {
    level: normalizedLevel,
    maxAiCalls: AI_CALL_BUDGET[normalizedLevel],
    aiCallsUsed: 0,
    round: 1,
    sceneId,
    npcId,
    day,
    dc,
    degradedToL0: normalizedLevel === "L0",
    history: [],
  };
}

export function canInvokeNegotiationAi(session) {
  if (!session || session.degradedToL0) return false;
  return session.aiCallsUsed < session.maxAiCalls;
}

// 消费一次 AI 单包回复（对方回应 + 随从插话 + 离散标签同包返回，严锁调用预算）
export function applyNegotiationAiPacket(session, rawAiText, resolveInput = {}) {
  if (!canInvokeNegotiationAi(session)) {
    throw new Error(`交涉会话 ${session?.level} 已达到 AI 调用预算上限（${session?.maxAiCalls}）`);
  }
  const { cleanText, tags } = parseNegotiationTagBlock(rawAiText);
  const outcome = resolveNegotiation({
    ...resolveInput,
    level: session.level,
    dc: session.dc,
    sceneId: session.sceneId,
    npcId: session.npcId,
    day: session.day,
    round: session.round,
    aiTags: tags,
  });
  const nextSession = {
    ...session,
    aiCallsUsed: session.aiCallsUsed + 1,
    round: session.round + 1,
    history: [...session.history, { round: session.round, mode: "ai", cleanText, tags, score: outcome.score }],
  };
  return { session: nextSession, cleanText, tags, outcome };
}

// 超时或离线时无缝降级至 L0 四策快选（零阻塞）
export function degradeNegotiationToL0(session, { tacticFit = "neutral", ...resolveInput } = {}) {
  const outcome = resolveNegotiation({
    ...resolveInput,
    level: "L0",
    dc: session.dc,
    tacticFit,
    sceneId: session.sceneId,
    npcId: session.npcId,
    day: session.day,
    round: session.round,
    aiTags: null,
  });
  const nextSession = {
    ...session,
    degradedToL0: true,
    round: session.round + 1,
    history: [...session.history, { round: session.round, mode: "l0_fallback", tacticFit, score: outcome.score }],
  };
  return { session: nextSession, outcome };
}
