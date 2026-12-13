import { afterEach, describe, expect, it, vi } from "vitest";
import { emptyBodyProfile } from "../../domain/rules/character/bodyProfile.js";
import { initialNarratorState } from "../../domain/rules/narrator/narrator.js";
import { OWN_TEAM_SPAR_REASON } from "../../domain/rules/companion/companion.js";
import { startTrace } from "../../infra/actionTrace.js";
import { turnMonitor } from "../../infra/turnMonitor.js";
import { gameActions, gameStore, initGameStore, subscribeGameReplaced } from "../../store/gameStore.js";
import { buildPresence } from "../prompt/roundNotes.js";
import { playTurn } from "../playTurn.js";

const actionItem = (kind, target, text = "") => ({
  kind, target, item: "无", itemId: "", direction: "none",
  condition: "无", condition_text: "", stance: "casual",
  outcome: "无", risk: "无", confidence: 0.95, text, useKind: "", intimateLevel: "none",
});

function setupJudgePlayTurn({
  intakeActions,
  roomNpcs = [],
  companionState = {},
  initialTime = 17,
} = {}) {
  const room = { name: "鱼定村", exits: [], npcs: roomNpcs, items: [] };
  const char = { name: "少侠", gender: "男", hp: [100, 100], money: 100, special: { 气运: 5 }, neigong: 0, waigong: 0 };
  const varTree = { 角色: {}, 世界: {}, 主角: {} };
  const apiCfg = {
    apiType: "openai", model: "main-model", extractionModel: "extract-model",
    targetWordCount: 220, contextWindow: 20, maxTokens: 4000,
    streamEnabled: false, extractionEnabled: true, judgePipelineEnabled: true, bookkeepEnabled: false,
    callTokenLimits: {}, intentBudgets: {},
  };
  initGameStore({
    room, char, inv: [], skills: [], dao: { karma: 0, jie: 0 }, flags: [], questProgress: {},
    varTree, time: initialTime, convo: [], log: [], companionState, innerRoomName: null,
  });

  const addLog = vi.fn();
  const commitRound = vi.fn((d) => {
    if (!d.isTalk) d.setTime((t) => t + 1);
  });
  const aiCalls = [];
  const intakeJson = JSON.stringify({
    read: "测试听意",
    refIds: [],
    actions: intakeActions,
    proposals: [],
  });
  const ai = {
    chat: vi.fn(async (messages, chatOpts) => {
      const promptText = String(chatOpts?.systemPrompt || "")
        + "\n"
        + (messages || []).map((m) => String(typeof m === "string" ? m : (m?.content ?? m?.text ?? ""))).join("\n");
      aiCalls.push(promptText);
      if (promptText.includes("听意员")) return { text: intakeJson };
      return { text: '正文叙事一句。\n---SEAL---\n{"fills":{},"respondedNpcs":[],"spontaneousPact":null}' };
    }),
  };

  const trace = startTrace("own-team-spar-judge-test");
  const ctx = {
    ai,
    apiCfg,
    convo: [],
    isTalk: false,
    isSettle: false,
    gm: false,
    innerRoomName: null,
    prompt: {
      room, char, inv: [], skills: [], dao: { karma: 0, jie: 0 }, flags: [], questProgress: {},
      varTree, time: initialTime, preset: { scenario: "测试剧本" }, companionState, nsfwOn: false,
      activeTarget: null, isTalk: false, gm: false, movingDir: null, lockedDestName: null,
      outerDepart: null, innerRoomName: null, apiCfg, getTimeStr: () => "酉时",
      hasInnerMap: () => false, describeEquipment: () => "", describeTodayForAI: () => "",
      buildPresence,
    },
    callDeps: () => ({
      varTree, gm: false, isSettle: false, isTalk: false, room, time: initialTime, companionState,
      intent: { code: "UNKNOWN", label: "无法判定" }, apiCfg, narrator: initialNarratorState(),
      scenario: "测试剧本", budgetInstruction: null, npcLoreBlockWithQuest: "",
      visibleNpcsCount: roomNpcs.length, charName: char.name, charBodyProfile: emptyBodyProfile(),
      pickupJudgment: null, convo: [], nsfwOn: false, ctx: "", recallBlock: "",
      reunionBlock: "", hist: "", mainConvo: [], gambleTalkCtx: null, recallInfo: null,
      _trace: trace, addLog, setLog: gameActions.setLog,
    }),
    memory: {
      varTreeLatest: varTree, roomNpcNames: roomNpcs.map((n) => n.name), time: initialTime, apiCfg, flags: [],
      recall: { apiCfg, cmd: "", lastAiText: "", room, varTreeLatest: varTree, flags: [], activeTarget: null, isTalk: false, talkTarget: null },
    },
    state: { room, char, inv: [], dao: { karma: 0, jie: 0 } },
    _trace: trace,
    commitDeps: (turn) => ({
      turn,
      isTalk: false,
      setTime: gameActions.setTime,
      addLog,
    }),
    commitRound,
    getGameState: () => gameStore.getState(),
    gameActions,
    subscribeGameReplaced,
  };

  return { ctx, ai, aiCalls, addLog, commitRound };
}

describe("B02 判官侧同伴切磋前置拦截（不耗时）", () => {
  afterEach(() => {
    turnMonitor.clear();
  });

  it("纯同伴切磋（随行同伴白栖雪）：判官直接无动作拒决，不调主叙事、不扣 1 时辰", async () => {
    const companionState = {
      baiqixue: { unlocked: true, data: { name: "白栖雪", id: "bqx", levelCap: 4 } },
    };
    const { ctx, ai, aiCalls, addLog, commitRound } = setupJudgePlayTurn({
      intakeActions: [actionItem("duel", "白栖雪", "跟白栖雪切磋")],
      roomNpcs: [{ name: "铁匠" }],
      companionState,
      initialTime: 17,
    });

    const res = await playTurn(ctx, "跟白栖雪切磋");

    expect(res).toMatchObject({
      ok: true,
      done: true,
      turnRefused: true,
      refuseKind: "own_team_spar",
      refuseReason: OWN_TEAM_SPAR_REASON,
    });
    expect(ai.chat).toHaveBeenCalledTimes(1);
    expect(aiCalls[0]).toContain("听意员");
    expect(commitRound).not.toHaveBeenCalled();
    expect(gameStore.getState().time).toBe(17);
    const logTexts = addLog.mock.calls.flatMap(([entries]) => entries || []).map((e) => e.text);
    expect(logTexts.some((t) => t.includes(OWN_TEAM_SPAR_REASON))).toBe(true);
  });

  it("纯同伴切磋（room.npcs 原始对象按 companionState 已解锁名册拦截）：同样不扣 1 时辰", async () => {
    const companionState = {
      pearl: { unlocked: true, stationed: { district: "鱼定村", roomId: "main" }, data: { name: "珍珠", id: "pearl" } },
    };
    const { ctx, ai, commitRound } = setupJudgePlayTurn({
      intakeActions: [actionItem("duel", "珍珠", "跟珍珠切磋")],
      roomNpcs: [{ name: "珍珠", id: "pearl_room" }],
      companionState,
      initialTime: 17,
    });

    const res = await playTurn(ctx, "跟珍珠切磋");

    expect(res).toMatchObject({ ok: true, done: true, turnRefused: true, refuseKind: "own_team_spar" });
    expect(ai.chat).toHaveBeenCalledTimes(1);
    expect(commitRound).not.toHaveBeenCalled();
    expect(gameStore.getState().time).toBe(17);
  });

  it("混合动作回合（同伴切磋 + 向铁匠问价）：不早退，保留铁匠交易意向且过滤被拦切磋", async () => {
    const companionState = {
      baiqixue: { unlocked: true, data: { name: "白栖雪", id: "bqx", levelCap: 4 } },
    };
    const { ctx, ai, aiCalls, commitRound } = setupJudgePlayTurn({
      intakeActions: [
        actionItem("duel", "白栖雪", "跟白栖雪切磋"),
        actionItem("trade", "铁匠", "问问铁匠卖什么"),
      ],
      roomNpcs: [{ name: "铁匠" }],
      companionState,
      initialTime: 17,
    });

    const res = await playTurn(ctx, "跟白栖雪切磋，顺便问问铁匠卖什么");

    expect(res.ok).toBe(true);
    expect(res.turnRefused).toBeUndefined();
    expect(ai.chat).toHaveBeenCalledTimes(2);
    expect(commitRound).toHaveBeenCalledTimes(1);
    expect(gameStore.getState().time).toBe(18);
    expect(res.turn?.deferredIntents).toEqual([
      { kind: "trade", target: "铁匠", text: "问问铁匠卖什么" },
    ]);
    // 主叙事收到了失败回执，不得写成已向同伴邀战
    expect(aiCalls[1]).toContain(OWN_TEAM_SPAR_REASON);
    expect(aiCalls[1]).toContain("未能如愿");
  });

  it("混合动作回合（搭话 + 同伴切磋）：保留搭话动作正常叙事，同伴切磋不进 deferredIntents", async () => {
    const companionState = {
      baiqixue: { unlocked: true, data: { name: "白栖雪", id: "bqx", levelCap: 4 } },
    };
    const { ctx, ai, aiCalls, commitRound } = setupJudgePlayTurn({
      intakeActions: [
        actionItem("talk", "才旦", "跟才旦打个招呼"),
        actionItem("duel", "白栖雪", "再跟白栖雪切磋"),
      ],
      roomNpcs: [{ name: "才旦" }],
      companionState,
      initialTime: 17,
    });

    const res = await playTurn(ctx, "跟才旦打个招呼，再跟白栖雪切磋");

    expect(res.ok).toBe(true);
    expect(res.turnRefused).toBeUndefined();
    expect(ai.chat).toHaveBeenCalledTimes(2);
    expect(commitRound).toHaveBeenCalledTimes(1);
    expect(gameStore.getState().time).toBe(18);
    expect(res.turn?.deferredIntents).toEqual([]);
    expect(aiCalls[1]).toContain(OWN_TEAM_SPAR_REASON);
  });
});
