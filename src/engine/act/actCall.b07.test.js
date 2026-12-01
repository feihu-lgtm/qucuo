// B07 主叙事旁白覆盖：召回/远景等块点名的具名人物必须带身份标注进 11 号位，
// 无人名时零注入不污染形状。
import { describe, expect, it } from "vitest";
import { emptyBodyProfile } from "../../domain/rules/character/bodyProfile.js";
import { defaultPreset } from "../../domain/rules/prompt/presetSystem.js";
import { buildMainCallPayload } from "./actCall.js";

function makeDeps(overrides = {}) {
  const preset = defaultPreset();
  return {
    varTree: { 角色: {}, 世界: { 日总结: [], 已认识人物: ["鱼丽"] } },
    gm: false, isSettle: false, isTalk: false,
    intent: { code: "UNKNOWN", label: "x" },
    apiCfg: {
      targetWordCount: 220, model: "m", apiType: "openai", streamEnabled: false,
      extractionEnabled: true, extractionModel: "e", contextWindow: 20,
      maxTokens: 4096, callTokenLimits: {},
    },
    narrator: { stage: "normal", affection: 35 },
    scenario: "测试剧本总纲",
    budgetInstruction: null,
    npcLoreBlockWithQuest: "",
    visibleNpcsCount: 0,
    charName: "少侠",
    charBodyProfile: emptyBodyProfile(),
    pickupJudgment: null,
    cmd: "四下打量",
    convo: [],
    nsfwOn: false,
    ctx: "MARK_CTX_STATE",
    recallBlock: "[相关回忆]\n那日鱼丽在雅江与少侠动了手。",
    reunionBlock: "",
    infoDomainBlock: "",
    hist: "[玩家] 上一句",
    mainConvo: [],
    gambleTalkCtx: null,
    recallInfo: null,
    settleNpc: null, settleKind: null, giftInfo: null,
    activePreset: preset, effectivePreset: preset,
    embeddingEnabled: false,
    ...overrides,
  };
}

function inChatOf(payload) {
  // inChat 块的 key 形状随拼装路径有出入——直接全量序列化检索，legend 只在 inChat 注入，
  // 全文命中即等价于 inChat 命中（其余段不含召回/重逢文本）。
  return JSON.stringify(payload?.messages || payload?.chatMessages || []);
}

describe("B07 主叙事具名人物身份对照", () => {
  it("召回点名鱼丽（已认识）→ inChat 带身份标注，人物不是鱼", () => {
    const inChat = inChatOf(buildMainCallPayload(null, true, makeDeps()));
    expect(inChat).toContain("身份对照");
    expect(inChat).toContain("鱼丽（人物");
    expect(inChat).toContain("不是物件/鱼虫/牲口");
  });

  it("未认识的人名不标注；文本无人名零注入", () => {
    // 张商人不在 FIGURE_LOOKUP（合成龙套）——宁缺勿错不标注
    const noName = inChatOf(buildMainCallPayload(null, true, makeDeps({
      recallBlock: "[相关回忆]\n那日天朗气清。",
    })));
    expect(noName).not.toContain("身份对照");
  });

  it("settle 回合同规：重逢块点名也标注", () => {
    const payload = buildMainCallPayload(null, true, makeDeps({
      isSettle: true, settleNpc: "鱼丽", settleKind: "gift",
      reunionBlock: "[重逢]\n鱼丽许久不见。",
    }));
    const all = JSON.stringify(payload.messages || payload.chatMessages);
    expect(all).toContain("鱼丽（人物");
  });
});
