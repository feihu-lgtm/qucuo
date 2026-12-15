import { describe, expect, it, vi } from "vitest";
import { emptyBodyProfile } from "../domain/rules/character/bodyProfile.js";
import { initialNarratorState } from "../domain/rules/narrator/narrator.js";
import { startTrace } from "../infra/actionTrace.js";
import { applyKnowledgeTreeDiff } from "../domain/rules/prompt/knowledge.js";
import { gameActions, GAME_KEYS, gameStore, initGameStore, subscribeGameReplaced } from "../store/gameStore.js";
import { getRngState, random, setRngState, setSeed } from "../utils/rng.js";
import { loadSquares, serializeSquares } from "../domain/rules/map/mapSquares.js";
import { createMockAi } from "./ports/ai.js";
import { createExtractionState, runTurn } from "./runTurn.js";
import { playTurn, ROLLBACK_KEYS } from "./playTurn.js";
import { refAccessors } from "../tests/mockRef.js";
import { commitRound } from "./act/commitRound.js";
import { npcArtVariantContext, privateVariantKeyOf } from "../domain/rules/npc/npcArtVariant.js";
import { NPC_ART_PRIVATE_VARIANTS } from "../domain/data/art/artManifest.js";

// 私密立绘按场景 seed 随机：用同一套上下文算出这一场的期望键，再断言显示 URL 与池内成员。
function expectPrivateDisplay(name, state, url) {
  const key = privateVariantKeyOf(name, npcArtVariantContext(name, state).privateSeed);
  expect(NPC_ART_PRIVATE_VARIANTS[name]).toContain(key);
  expect(decodeURIComponent(url)).toBe(`/art/npc/${name}·${key}.webp`);
}

function createPlayTurnContext(ai, commitRound) {
  const room = { name: "石阶", exits: [], npcs: [], items: [] };
  const char = { name: "测试主角", gender: "男", hp: [10, 10], special: {}, neigong: 0, waigong: 0 };
  const varTree = { 角色: {}, 世界: {}, 主角: {} };
  const apiCfg = {
    apiType: "openai", model: "test-model", targetWordCount: 220, contextWindow: 20,
    streamEnabled: false, extractionEnabled: false, bookkeepEnabled: false, callTokenLimits: {}, intentBudgets: {},
  };
  const trace = startTrace("play-turn-test");
  const ctx = {
    ai,
    apiCfg,
    convo: [],
    isTalk: false,
    prompt: {
      room, char, inv: [], skills: [], dao: { karma: 0, jie: 0 }, flags: [], questProgress: {},
      varTree, time: 1, preset: { scenario: "测试剧本总纲" }, companionState: {}, nsfwOn: false,
      activeTarget: null, isTalk: false, gm: false, movingDir: null, lockedDestName: null,
      outerDepart: null, innerRoomName: null, apiCfg, getTimeStr: () => "卯时",
      hasInnerMap: () => false, describeEquipment: () => "", describeTodayForAI: () => "",
    },
    callDeps: () => ({
      varTree, gm: false, isSettle: false, isTalk: false,
      intent: { code: "UNKNOWN", label: "无法判定" }, apiCfg, narrator: initialNarratorState(),
      scenario: "测试剧本总纲", budgetInstruction: null, npcLoreBlockWithQuest: "",
      visibleNpcsCount: 0, charName: char.name, charBodyProfile: emptyBodyProfile(),
      pickupJudgment: null, convo: [], nsfwOn: false, ctx: "", recallBlock: "",
      reunionBlock: "", hist: "", mainConvo: [], gambleTalkCtx: null, recallInfo: null,
      _trace: trace, addLog: () => {}, setLog: () => {},
    }),
    memory: {
      varTreeLatest: varTree, roomNpcNames: [], time: 1, apiCfg, flags: [],
      recall: { apiCfg, cmd: "探索石阶", lastAiText: "", room, varTreeLatest: varTree, flags: [], activeTarget: null, isTalk: false, talkTarget: null },
    },
    state: { room, char, inv: [], dao: {} },
    _trace: trace,
    refs: {
      varTreeRef: { current: varTree },
      roomMapRef: { current: { 石阶: { npcs: [], items: [] } } },
      dayMaterialRef: { current: [] },
    },
    commitDeps: (turn) => ({ turn, setPot: gameActions.setPot }),
    commitRound,
    getGameState: () => gameStore.getState(), gameActions, subscribeGameReplaced,
  };
  return ctx;
}

describe("stale turn handling", () => {
  it("does not commit an AI response after turn invalidation", async () => {
    let releaseResponse;
    let signalStarted;
    const started = new Promise((resolve) => { signalStarted = resolve; });
    const response = new Promise((resolve) => { releaseResponse = resolve; });
    const ai = { chat: vi.fn(() => { signalStarted(); return response; }) };
    const committed = vi.fn();
    const ctx = createPlayTurnContext(ai, committed);
    const generation = { current: 0 };
    ctx.isStale = () => generation.current !== 0;
    const callDeps = ctx.callDeps;
    ctx.callDeps = (...args) => ({ ...callDeps(...args), isStale: ctx.isStale });

    const pendingTurn = playTurn(ctx, "探索石阶");
    await started;
    generation.current += 1;
    releaseResponse({ text: '{"output":["迟到的叙事"],"delta":{"pot":3}}', finishReason: "stop" });

    await expect(pendingTurn).resolves.toMatchObject({ ok: false, stale: true });
    expect(committed).not.toHaveBeenCalled();
    expect(ctx._trace.phases).toEqual(["MACHINE", "AI_WAIT", "DISCARDED"]);
  });
});

describe("runTurn", () => {
  it("WO-16G-G2：判官链下复合自由行动 turn.intake 恰好一次、全程无 intent.classify", async () => {
    const calls = [];
    const callOpts = [];
    const intakeJson = JSON.stringify({
      read: "送刀再闲聊", refIds: [],
      actions: [
        { kind: "give", target: "才旦", item: "霜牙短刀", itemId: "", direction: "none", condition: "无", condition_text: "", stance: "casual", outcome: "无", risk: "无", confidence: 0.9, text: "送刀", useKind: "", intimateLevel: "none" },
        { kind: "talk", target: "才旦", item: "无", itemId: "", direction: "none", condition: "无", condition_text: "", stance: "casual", outcome: "无", risk: "无", confidence: 0.9, text: "闲聊", useKind: "", intimateLevel: "none" },
      ],
      proposals: [],
    });
    const ai = {
      async chat(messages, chatOpts) {
        const all = String(chatOpts?.systemPrompt || "") + "\n" + (messages || []).map((m) => String(typeof m === "string" ? m : (m?.content ?? m?.text ?? ""))).join("\n");
        calls.push(all);
        callOpts.push(chatOpts);
        if (all.includes("听意员")) return { text: intakeJson };
        return { text: '正文叙事一句。\n---SEAL---\n{"fills":{},"respondedNpcs":[],"spontaneousPact":null}' };
      },
    };
    const varTree = { 角色: {} };
    const deps = {
      convo: [], addLog: vi.fn(), setConvo: vi.fn(),
      apiCfg: { extractionEnabled: true, judgePipelineEnabled: true, streamEnabled: false, maxTokens: 4000, model: "main-x", extractionModel: "extract-y" },
      intent: { code: "UNKNOWN", label: "无法判定" },
      room: { name: "鱼定村", npcs: [{ name: "才旦" }], items: [], exits: [] },
      inv: [{ id: "it_x", name: "霜牙短刀", category: "weapon" }],
      char: { hp: [80, 100], special: { 气运: 5 } }, skills: [],
      varTree, memory: { varTreeLatest: varTree, recall: { lastAiText: "" } },
      gm: false, flags: [],
      narrator: initialNarratorState(), narratorStage: initialNarratorState().stage,
      scenario: "测试剧本", preset: { scenario: "测试剧本" },
      charBodyProfile: emptyBodyProfile(), charName: "少侠",
      dao: { karma: 0, jie: 0 }, questProgress: {}, companionState: {},
      time: 1, getTimeStr: () => "卯时",
      hasInnerMap: () => false, describeEquipment: () => "", describeTodayForAI: () => "",
      visibleNpcsCount: 1, npcLoreBlockWithQuest: "",
      isTalk: false,
      ai,
    };
    const turn = await runTurn(deps, "把霜牙短刀送给才旦，再跟他聊聊家常");

    expect(turn).toBeTruthy();
    // 前哨听意恰好一次——串行双调用已消除
    expect(calls.filter((c) => c.includes("听意员"))).toHaveLength(1);
    // 旧行动识别器（intent.classify）全程零调用
    expect(calls.filter((c) => c.includes("行动识别器"))).toHaveLength(0);
    // WO-16G-G2 模型口径钉住：前哨走提取链模型（extractionModel 优先于主模型）且关思考
    const intakeIdx = calls.findIndex((c) => c.includes("听意员"));
    expect(callOpts[intakeIdx]?.cfg?.model).toBe("extract-y");
    expect(callOpts[intakeIdx]?.cfg?.thinkingMode).toBe("off");
    // 主叙事仍用主模型——提取链口径不影响主调用
    const mainIdx = calls.findIndex((c, i) => i !== intakeIdx && c.length > 100);
    if (mainIdx >= 0) expect(callOpts[mainIdx]?.cfg?.model ?? "main-x").toBe("main-x");
  });

  it("WO-16G-G2：纯搭话跳过前哨——零 intake 调用，判官 talkOnly 照常", async () => {
    const calls = [];
    const ai = {
      async chat(messages, chatOpts) {
        const all = String(chatOpts?.systemPrompt || "") + "\n" + (messages || []).map((m) => String(typeof m === "string" ? m : (m?.content ?? ""))).join("\n");
        calls.push(all);
        return { text: '才旦笑着应了。\n---SEAL---\n{"fills":{},"respondedNpcs":[],"spontaneousPact":null}' };
      },
    };
    const varTree = { 角色: {} };
    const deps = {
      convo: [], addLog: vi.fn(), setConvo: vi.fn(),
      apiCfg: { extractionEnabled: true, judgePipelineEnabled: true, streamEnabled: false, maxTokens: 4000 },
      intent: { code: "TALK_CASUAL", label: "日常闲聊" },
      room: { name: "鱼定村", npcs: [{ name: "才旦" }], items: [], exits: [] },
      inv: [], char: { hp: [80, 100], special: { 气运: 5 } }, skills: [],
      varTree, memory: { varTreeLatest: varTree, recall: { lastAiText: "" } },
      gm: false, flags: [],
      narrator: initialNarratorState(), narratorStage: initialNarratorState().stage,
      scenario: "测试剧本", preset: { scenario: "测试剧本" },
      charBodyProfile: emptyBodyProfile(), charName: "少侠",
      dao: { karma: 0, jie: 0 }, questProgress: {}, companionState: {},
      time: 1, getTimeStr: () => "卯时",
      hasInnerMap: () => false, describeEquipment: () => "", describeTodayForAI: () => "",
      visibleNpcsCount: 1, npcLoreBlockWithQuest: "",
      isTalk: true, talkTarget: "才旦",
      ai,
    };
    const turn = await runTurn(deps, "才旦，最近可好？");
    expect(turn).toBeTruthy();
    // 纯搭话：前哨零调用——听意单本地合成
    expect(calls.filter((c) => c.includes("听意员"))).toHaveLength(0);
    // 判官链仍激活：talk 对象系统推导照常（respondedNpcs 来源）
    expect(turn.derivedRespondedNpcs).toEqual(["才旦"]);
    expect(turn.judgePipelineActive).toBe(true);
  });

  it("WO-16G-G2 混合分流：搭话有任务推进候选时仍调一次 turn.intake（说动通道不断）", async () => {
    const calls = [];
    const intakeJson = JSON.stringify({
      read: "说动老猎户", refIds: [],
      actions: [{ kind: "talk", target: "老猎户", item: "无", itemId: "", direction: "none", condition: "无", condition_text: "", stance: "sincere", outcome: "无", risk: "无", confidence: 0.8, text: "老猎户，教我几手吧", useKind: "", intimateLevel: "none" }],
      proposals: [{ claim: "向老猎户复命", kind: "quest_advance", fit: "natural", questId: "village1_lubujianbuping", flag: "quest_village1_s3" }],
    });
    const ai = {
      async chat(messages, chatOpts) {
        const all = String(chatOpts?.systemPrompt || "") + "\n" + (messages || []).map((m) => String(typeof m === "string" ? m : (m?.content ?? ""))).join("\n");
        calls.push(all);
        if (all.includes("听意员")) return { text: intakeJson };
        return { text: '大娘点头。\n---SEAL---\n{"fills":{},"respondedNpcs":[],"spontaneousPact":null}' };
      },
    };
    const varTree = { 角色: {} };
    const deps = {
      convo: [], addLog: vi.fn(), setConvo: vi.fn(),
      apiCfg: { extractionEnabled: true, judgePipelineEnabled: true, streamEnabled: false, maxTokens: 4000 },
      intent: { code: "TALK_CASUAL", label: "日常闲聊" },
      // 路见不平走到复命段（猎户小屋、无抉择）+ 人在小屋 → questAdvanceCandidates 非空
      room: { name: "鱼定村", npcs: [{ name: "老猎户" }], items: [], exits: [] }, innerRoomName: "猎户小屋",
      inv: [], char: { hp: [80, 100], special: { 气运: 5 } }, skills: [],
      varTree, memory: { varTreeLatest: varTree, recall: { lastAiText: "" } },
      gm: false, flags: ["quest_village1_ask", "quest_village1_s1", "quest_village1_s2_b"],
      narrator: initialNarratorState(), narratorStage: initialNarratorState().stage,
      scenario: "测试剧本", preset: { scenario: "测试剧本" },
      charBodyProfile: emptyBodyProfile(), charName: "少侠",
      dao: { karma: 0, jie: 0 }, questProgress: { village1_lubujianbuping: { status: "active", currentStageIndex: 3 } }, companionState: {},
      time: 1, getTimeStr: () => "卯时",
      hasInnerMap: () => false, describeEquipment: () => "", describeTodayForAI: () => "",
      visibleNpcsCount: 1, npcLoreBlockWithQuest: "",
      isTalk: true, talkTarget: "老猎户",
      ai,
    };
    const turn = await runTurn(deps, "老猎户，教我几手吧");
    expect(turn).toBeTruthy();
    // 有候选：前哨必须调用——且恰好一次（混合分流的成本是有意保留的）
    expect(calls.filter((c) => c.includes("听意员"))).toHaveLength(1);
    expect(turn.judgePipelineActive).toBe(true);
  });



  it("WO-16F-F2c 交互意向：duel/trade 挂 turn.deferredIntents，叙事注入意向口径而非已打已买", async () => {
    const calls = [];
    const intakeJson = JSON.stringify({
      read: "邀战铁匠再问价掌柜", refIds: [],
      actions: [
        { kind: "duel", target: "铁匠", item: "无", itemId: "", direction: "none", condition: "无", condition_text: "", stance: "casual", outcome: "无", risk: "无", confidence: 0.8, text: "想和铁匠切磋", useKind: "", intimateLevel: "none" },
        { kind: "trade", target: "掌柜", item: "无", itemId: "", direction: "none", condition: "无", condition_text: "", stance: "casual", outcome: "无", risk: "无", confidence: 0.8, text: "问问掌柜有什么好货", useKind: "", intimateLevel: "none" },
        { kind: "duel", target: "路人乙", item: "无", itemId: "", direction: "none", condition: "无", condition_text: "", stance: "casual", outcome: "无", risk: "无", confidence: 0.5, text: "还想打路人", useKind: "", intimateLevel: "none" },
      ],
      proposals: [],
    });
    const ai = {
      async chat(messages, chatOpts) {
        const all = String(chatOpts?.systemPrompt || "") + "\n" + (messages || []).map((m) => String(typeof m === "string" ? m : (m?.content ?? ""))).join("\n");
        calls.push(all);
        if (all.includes("听意员")) return { text: intakeJson };
        return { text: '铁匠抱拳。\n---SEAL---\n{"fills":{},"respondedNpcs":[],"spontaneousPact":null}' };
      },
    };
    const varTree = { 角色: {} };
    const deps = {
      convo: [], addLog: vi.fn(), setConvo: vi.fn(),
      apiCfg: { extractionEnabled: true, judgePipelineEnabled: true, streamEnabled: false, maxTokens: 4000 },
      intent: { code: "FREE", label: "自由行动" },
      room: { name: "鱼定村", npcs: [{ name: "铁匠" }, { name: "掌柜" }], items: [], exits: [] },
      inv: [], char: { hp: [80, 100], special: { 气运: 5 } }, skills: [],
      varTree, memory: { varTreeLatest: varTree, recall: { lastAiText: "" } },
      gm: false, flags: [],
      narrator: initialNarratorState(), narratorStage: initialNarratorState().stage,
      scenario: "测试剧本", preset: { scenario: "测试剧本" },
      charBodyProfile: emptyBodyProfile(), charName: "少侠",
      dao: { karma: 0, jie: 0 }, questProgress: {}, companionState: {},
      time: 1, getTimeStr: () => "卯时",
      hasInnerMap: () => false, describeEquipment: () => "", describeTodayForAI: () => "",
      visibleNpcsCount: 2, npcLoreBlockWithQuest: "",
      isTalk: false,
      ai,
    };
    const turn = await runTurn(deps, "跟铁匠切磋，再问问掌柜有什么货");
    expect(turn).toBeTruthy();
    // 收集成功两条（在场铁匠/掌柜），路人乙不在场被滤掉不进意向
    expect(turn.deferredIntents).toHaveLength(2);
    expect(turn.deferredIntents[0]).toMatchObject({ kind: "duel", target: "铁匠" });
    expect(turn.deferredIntents[1]).toMatchObject({ kind: "trade", target: "掌柜" });
    // 叙事输入（判官铁律块）是意向口径：邀战/问价，绝不是已开打/已成交
    const judgeInput = calls.find((c) => c.includes("交互意向")) || "";
    expect(judgeInput).toContain("邀战");
    expect(judgeInput).toContain("问价");
    expect(judgeInput).toContain("不得写已开打或胜负");
    expect(judgeInput).toContain("不得写已成交");
    expect(judgeInput).toContain("未能如愿"); // 路人乙不在场失败回执
  });

  it("WO-16F-F2c 闸门：talkOnly/条件句不收集交互意向", async () => {
    const intakeJson = JSON.stringify({
      read: "要是没人就打铁匠", refIds: [],
      actions: [
        { kind: "duel", target: "铁匠", item: "无", itemId: "", direction: "none", condition: "遇敌", condition_text: "要是碰上", stance: "casual", outcome: "无", risk: "无", confidence: 0.8, text: "打铁匠", useKind: "", intimateLevel: "none" },
      ],
      proposals: [],
    });
    const ai = {
      async chat(messages, chatOpts) {
        const all = String(chatOpts?.systemPrompt || "") + "\n" + (messages || []).map((m) => String(typeof m === "string" ? m : (m?.content ?? ""))).join("\n");
        if (all.includes("听意员")) return { text: intakeJson };
        return { text: '嗯。\n---SEAL---\n{"fills":{},"respondedNpcs":[],"spontaneousPact":null}' };
      },
    };
    const varTree = { 角色: {} };
    const deps = {
      convo: [], addLog: vi.fn(), setConvo: vi.fn(),
      apiCfg: { extractionEnabled: true, judgePipelineEnabled: true, streamEnabled: false, maxTokens: 4000 },
      intent: { code: "FREE", label: "自由行动" },
      room: { name: "鱼定村", npcs: [{ name: "铁匠" }], items: [], exits: [] },
      inv: [], char: { hp: [80, 100], special: { 气运: 5 } }, skills: [],
      varTree, memory: { varTreeLatest: varTree, recall: { lastAiText: "" } },
      gm: false, flags: [],
      narrator: initialNarratorState(), narratorStage: initialNarratorState().stage,
      scenario: "测试剧本", preset: { scenario: "测试剧本" },
      charBodyProfile: emptyBodyProfile(), charName: "少侠",
      dao: { karma: 0, jie: 0 }, questProgress: {}, companionState: {},
      time: 1, getTimeStr: () => "卯时",
      hasInnerMap: () => false, describeEquipment: () => "", describeTodayForAI: () => "",
      visibleNpcsCount: 1, npcLoreBlockWithQuest: "",
      isTalk: false,
      ai,
    };
    const turn = await runTurn(deps, "要是碰上就打铁匠");
    // condition≠无：不收集——deferredIntents 为空（null）
    expect(turn.deferredIntents || null).toBeNull();
  });

  it("normalizes and returns a duel request for an NPC present in the room", async () => {
    const npc = { name: "才旦" };
    const commit = vi.fn();
    const ctx = createPlayTurnContext(
      createMockAi(['{"output":["双方摆开架势"],"duelRequest":"才旦"}']),
      commit,
    );
    ctx.state.room.npcs = [npc];

    const result = await playTurn(ctx, "向才旦切磋");

    expect(result).toMatchObject({ ok: true, duelRequest: npc });
    expect(result.turn.p.duelRequest).toBe(npc);
    expect(commit).toHaveBeenCalledWith(expect.objectContaining({
      turn: expect.objectContaining({ p: expect.objectContaining({ duelRequest: npc }) }),
    }));
  });

  it("restores rollback keys and RNG while preserving concurrent log writes（WO-06：refs 已清退，不再参与回滚）", async () => {
    const originalStore = structuredClone(gameStore.getState());
    const originalRng = getRngState();
    const originalSquares = serializeSquares();
    const initialStore = Object.fromEntries(GAME_KEYS.map((key) => [key, null]));
    initialStore.room = { name: "石阶", exits: [], npcs: [], items: [] };
    initialStore.char = { name: "测试主角", hp: [10, 10], special: {} };
    initialStore.varTree = { 角色: {}, 世界: {}, 主角: {} };
    initialStore.pot = 7;
    initialStore.log = [{ t: "sys", text: "before" }];
    initGameStore(initialStore);
    loadSquares({ 石阶: { npcs: [], items: [{ name: "before" }] } });
    setSeed(8123);
    const before = structuredClone(gameStore.getState());
    const rngBefore = getRngState();
    const squaresBefore = serializeSquares();

    const committed = await playTurn(createPlayTurnContext(
      createMockAi(['{"output":["叙事"],"delta":{"pot":3}}']),
      ({ turn, setPot }) => setPot(turn.p.delta.pot),
    ), "探索石阶");
    expect(committed.ok).toBe(true);
    expect(gameStore.getState().pot).toBe(3);

    initGameStore(before);
    setRngState(rngBefore);
    const roomBefore = gameStore.getState().room;
    const failingContext = createPlayTurnContext(
      createMockAi(['{"output":["叙事"]}']),
      (deps) => {
        for (const key of ROLLBACK_KEYS) {
          if (key === "room") continue;
          const setter = key === "varTree" ? "setVarTreeState" : `set${key[0].toUpperCase()}${key.slice(1)}`;
          gameActions[setter]({ changed: key });
        }
        gameActions.setLog((previous) => [...previous, { t: "sys", text: "concurrent commit" }]);
        // 并发见证改押 prepSeeds（非回合事务键）：questProgress 自 #776 起入 ROLLBACK_KEYS
        // （喂肉/邀伴叙事前结算回滚覆盖实证），不能再当非回滚见证用。
        gameActions.setPrepSeeds([{ id: "concurrent-seed", kind: "npc_plan" }]);
        loadSquares({ partial: { npcs: [], items: [] } });
        random();
        throw new Error("commit failed");
      },
    );
    const failed = await playTurn(failingContext, "探索石阶");
    expect(failed.ok).toBe(false);
    expect(failed.error.message).toBe("commit failed");
    for (const key of ROLLBACK_KEYS) expect(gameStore.getState()[key]).toEqual(before[key]);
    expect(gameStore.getState().room).toBe(roomBefore);
    expect(gameStore.getState().pot).toBe(before.pot);
    expect(gameStore.getState().log).toEqual([
      ...before.log,
      { t: "sys", text: "concurrent commit" },
    ]);
    expect(gameStore.getState().prepSeeds).toEqual([{ id: "concurrent-seed", kind: "npc_plan" }]);
    expect(getRngState()).toBe(rngBefore);
    expect(serializeSquares()).toEqual(squaresBefore);
    initGameStore(originalStore);
    setRngState(originalRng);
    loadSquares(originalSquares);
  });

  it("forwards the locked destination and its exits to extraction", () => {
    const extractionState = createExtractionState({
      state: {
        room: { name: "山脚", exits: ["东"] },
        char: { hp: [10, 10] },
        inv: [],
        dao: {},
      },
      getMapNode: (name) => name === "山门" ? { exits: { west: "山脚" } } : null,
    }, { varTree: {}, lockedDestName: "山门" });

    expect(extractionState.lockedDestName).toBe("山门");
    expect(extractionState.lockedExits).toEqual({ west: "山脚" });
  });

  it("merges knowledge changes onto the latest varTree without losing intervening edits", () => {
    const base = {
      角色: { 阿青: { 好感度: 1 } },
      世界: { 知识领域: { 事实: { 山洪: { 摘要: "", 知晓者: {} } } } },
    };
    const evolved = {
      ...base,
      世界: { 知识领域: { 事实: { 山洪: { 摘要: "山洪曾毁坏旧桥", 知晓者: {} } } } },
    };
    const latest = {
      角色: { 阿青: { 好感度: 8 }, 小满: { 好感度: 3 } },
      世界: { 知识领域: { 事实: { 山洪: { 摘要: "", 知晓者: { 阿青: { 途径: "目击", 得知回合: 6 } } }, 旧约: { 摘要: "旧约", 知晓者: {} } } } },
    };

    expect(applyKnowledgeTreeDiff(base, evolved, latest)).toEqual({
      角色: { 阿青: { 好感度: 8 }, 小满: { 好感度: 3 } },
      世界: { 知识领域: { 事实: { 山洪: { 摘要: "山洪曾毁坏旧桥", 知晓者: { 阿青: { 途径: "目击", 得知回合: 6 } } }, 旧约: { 摘要: "旧约", 知晓者: {} } } } },
    });
  });

  it("retries a truncated unparseable response and returns the next parsed result", async () => {
    const requests = [];
    const ai = createMockAi([
      { text: "{not json", finishReason: "length" },
      `{"output":["石阶旁的草叶轻轻摇动。"],"delta":{"pot":3}}\n<mvu>_.set('世界.天气', '晴');</mvu>`,
    ], { onRequest: (messages) => requests.push(messages) });
    const apiCfg = {
      apiType: "openai",
      model: "test-model",
      targetWordCount: 220,
      contextWindow: 20,
      streamEnabled: false,
      extractionEnabled: false,
      callTokenLimits: {},
      intentBudgets: {},
    };
    const result = await runTurn({
      ai,
      apiCfg,
      convo: [],
      isTalk: false,
      prompt: {
        room: { name: "石阶", exits: [], npcs: [], items: [] },
        char: { name: "测试主角", gender: "男", hp: [10, 10], special: {}, neigong: 0, waigong: 0 },
        inv: [],
        skills: [],
        dao: { karma: 0, jie: 0 },
        flags: [],
        questProgress: {},
        varTree: { 角色: {}, 世界: {}, 主角: {} },
        time: 1,
        preset: { scenario: "测试剧本总纲" },
        companionState: {},
        nsfwOn: false,
        activeTarget: null,
        isTalk: false,
        gm: false,
        movingDir: null,
        lockedDestName: null,
        outerDepart: null,
        innerRoomName: null,
        apiCfg,
        getTimeStr: () => "卯时",
        hasInnerMap: () => false,
        describeEquipment: () => "",
        describeTodayForAI: () => "",
      },
      callDeps: () => ({
        varTree: { 角色: {}, 世界: {}, 主角: {} },
        gm: false,
        isSettle: false,
        isTalk: false,
        intent: { code: "UNKNOWN", label: "无法判定，交由本次调用自行裁量" },
        apiCfg,
        narrator: initialNarratorState(),
        scenario: "测试剧本总纲",
        budgetInstruction: null,
        npcLoreBlockWithQuest: "",
        visibleNpcsCount: 0,
        charName: "测试主角",
        charBodyProfile: emptyBodyProfile(),
        pickupJudgment: null,
        convo: [],
        nsfwOn: false,
        ctx: "[状态] 测试状态行",
        recallBlock: "",
        reunionBlock: "",
        infoDomainBlock: "",
        hist: "",
        mainConvo: [],
        gambleTalkCtx: null,
        recallInfo: null,
        _trace: startTrace("run-turn-test"),
        addLog: () => {},
        setLog: () => {},
      }),
    }, "探索石阶");

    expect(JSON.stringify(requests[0])).toContain("探索石阶");
    expect(JSON.stringify(requests[0])).toContain("房间:石阶");
    expect(requests).toHaveLength(2);
    expect(result.p.output).toEqual(["石阶旁的草叶轻轻摇动。"]);
    expect(result.p.delta.pot).toBe(3);
    expect(result.mvuCommands).toHaveLength(1);
  });

  it("deduplicates _prefetchedRecall against rendered hist rather than raw mainConvo", async () => {
    const requests = [];
    const ai = createMockAi(['{"output":["风过石阶。"],"delta":{}}'], {
      onRequest: (messages) => requests.push(messages),
    });
    const ctx = createPlayTurnContext(ai, vi.fn());
    ctx.apiCfg.contextWindow = 2;
    ctx.convo = [
      { role: "user", content: "早先往事" },
      { role: "assistant", content: "已被滑动窗口裁掉的旧记忆" },
      { role: "user", content: "刚才动作" },
      { role: "assistant", content: "还留在当前历史里的近况" },
    ];
    ctx._prefetchedRecall = Promise.resolve({
      recallInfo: {
        visible: [
          { tier: "strong", text: "已被滑动窗口裁掉的旧记忆", meta: { turn: 1 } },
          { tier: "strong", text: "还留在当前历史里的近况", meta: { turn: 3 } },
        ],
      },
      recallBlock: "\n\n[往事]\n· （第1回合）已被滑动窗口裁掉的旧记忆\n· （第3回合）还留在当前历史里的近况",
    });

    await runTurn(ctx, "继续往里走");

    const serialized = JSON.stringify(requests[0]);
    expect(serialized).toContain("（第1回合）已被滑动窗口裁掉的旧记忆");
    expect(serialized).not.toContain("（第3回合）还留在当前历史里的近况");
  });

  it.each([
    [404, 1],
    [401, 1],
    [500, 3],
  ])("HTTP %i 主叙事调用 %i 次后放弃，整轮回滚", async (status, calls) => {
    const error = Object.assign(new Error(`OpenAI 兼容调用 HTTP ${status}：响应体为空`), { httpStatus: status });
    const ai = { chat: vi.fn(async () => { throw error; }) };
    const committed = vi.fn();
    const result = await playTurn(createPlayTurnContext(ai, committed), "探索石阶");
    expect(result).toMatchObject({ ok: false, error });
    expect(ai.chat).toHaveBeenCalledTimes(calls);
    expect(committed).not.toHaveBeenCalled();
  });

  it("429 按 Retry-After 等待，没有就指数退避，再重试", async () => {
    const limited = (retryAfterMs) => Object.assign(new Error("OpenAI 兼容调用 HTTP 429：Rate limit reached"), { httpStatus: 429, retryAfterMs });
    const ai = { chat: vi.fn()
      .mockRejectedValueOnce(limited(5000))
      .mockRejectedValueOnce(limited(undefined))
      .mockResolvedValueOnce({ text: '{"output":["石阶旁的草叶轻轻摇动。"],"delta":{}}', finishReason: "stop" }) };
    const ctx = createPlayTurnContext(ai, vi.fn());
    ctx.sleep = vi.fn(async () => {});
    const result = await playTurn(ctx, "探索石阶");
    expect(result.ok).toBe(true);
    expect(ai.chat).toHaveBeenCalledTimes(3);
    expect(ctx.sleep.mock.calls).toEqual([[5000], [4000]]);
  });

  it("429 要求等待超过 30 秒时不白重试", async () => {
    const error = Object.assign(new Error("HTTP 429：Rate limit reached"), { httpStatus: 429, retryAfterMs: 60000 });
    const ai = { chat: vi.fn(async () => { throw error; }) };
    const ctx = createPlayTurnContext(ai, vi.fn());
    ctx.sleep = vi.fn(async () => {});
    await expect(playTurn(ctx, "探索石阶")).resolves.toMatchObject({ ok: false, error });
    expect(ai.chat).toHaveBeenCalledTimes(1);
    expect(ctx.sleep).not.toHaveBeenCalled();
  });

  it("429 重试用尽仍失败就整轮回滚", async () => {
    const error = Object.assign(new Error("HTTP 429：Rate limit reached"), { httpStatus: 429 });
    const ai = { chat: vi.fn(async () => { throw error; }) };
    const committed = vi.fn();
    const ctx = createPlayTurnContext(ai, committed);
    ctx.sleep = vi.fn(async () => {});
    await expect(playTurn(ctx, "探索石阶")).resolves.toMatchObject({ ok: false, error });
    expect(ai.chat).toHaveBeenCalledTimes(3);
    expect(committed).not.toHaveBeenCalled();
  });

  it("空内容按空响应重试", async () => {
    const ai = createMockAi(["", '{"output":["石阶旁的草叶轻轻摇动。"],"delta":{}}']);
    const chat = vi.spyOn(ai, "chat");
    const committed = vi.fn();
    const result = await playTurn(createPlayTurnContext(ai, committed), "探索石阶");
    expect(result.ok).toBe(true);
    expect(chat).toHaveBeenCalledTimes(2);
    expect(committed).toHaveBeenCalledTimes(1);
  });

  it("runRecall 与 turn.intake 并行发起，且 fact.summary 不阻塞主调用前路径", async () => {
    const events = [];
    const vt = {
      角色: { 才旦: { 好感度: 10 } },
      世界: { 知识领域: { 事实: { f_pending: { id: "f_pending", 摘要: "", 知晓者: { 才旦: { 途径: "剧本", 得知回合: 0 } } } } } },
    };
    const intakeJson = JSON.stringify({
      read: "和才旦搭话", refIds: [],
      actions: [{ kind: "talk", target: "才旦", item: "无", itemId: "", direction: "none", condition: "无", condition_text: "", stance: "casual", outcome: "无", risk: "无", confidence: 0.9, text: "问好", useKind: "", intimateLevel: "none" }],
      proposals: [],
    });
    let releaseRecall;
    const prefetched = new Promise((resolve) => { releaseRecall = resolve; });
    const ai = {
      async chat(messages, chatOpts) {
        const text = String(chatOpts?.systemPrompt || "") + "\n" + (messages || []).map((m) => String(m?.content || "")).join("\n");
        if (text.includes("听意员")) {
          events.push("intake_called_before_recall_settled");
          releaseRecall({ recallInfo: { visible: [] }, recallBlock: "" });
          return { text: intakeJson };
        }
        if (text.includes("待补") || text.includes("概括成一句")) {
          events.push("summary_called");
          return { text: "不该在主调用前出现" };
        }
        events.push("main_called");
        return { text: '才旦点了点头。\n---SEAL---\n{"fills":{},"respondedNpcs":["才旦"],"spontaneousPact":null}' };
      },
    };
    const deps = {
      convo: [], addLog: vi.fn(), setConvo: vi.fn(),
      apiCfg: { extractionEnabled: true, judgePipelineEnabled: true, streamEnabled: false, maxTokens: 4000, model: "m", extractionModel: "e" },
      intent: { code: "UNKNOWN", label: "未知" },
      room: { name: "鱼定村", npcs: [{ name: "才旦" }], items: [], exits: [] },
      inv: [], char: { hp: [80, 100], special: { 气运: 5 } }, skills: [],
      varTree: vt,
      memory: { varTreeLatest: vt, roomNpcNames: ["才旦"], time: 1, apiCfg: {}, flags: [], recall: { lastAiText: "" } },
      _prefetchedRecall: prefetched,
      gm: false, flags: [],
      narrator: initialNarratorState(), narratorStage: initialNarratorState().stage,
      scenario: "测试剧本", preset: { scenario: "测试剧本" },
      charBodyProfile: emptyBodyProfile(), charName: "少侠",
      dao: { karma: 0, jie: 0 }, questProgress: {}, companionState: {},
      time: 1, getTimeStr: () => "卯时",
      hasInnerMap: () => false, describeEquipment: () => "", describeTodayForAI: () => "",
      visibleNpcsCount: 1, npcLoreBlockWithQuest: "",
      isTalk: false,
      ai,
    };
    const turn = await runTurn(deps, "朝才旦走过去招呼一声");
    expect(events).toEqual(["intake_called_before_recall_settled", "main_called"]);
    expect(turn.pendingFactIds).toEqual(["f_pending"]);
  });
});

// ── 空输出判败（核心律派工单）：空串/全空白/AI 报错/只有结构化字段或标签没正文——
// 整回合回滚：时辰不动、状态不动、commitRound 不进、ok:false。对照组：正常正文照过。
describe("空输出判败（核心律）", () => {
  const GAME_KEYS_SEED = () => {
    const initialStore = {};
    initialStore.room = { name: "石阶", exits: [], npcs: [], items: [] };
    initialStore.char = { name: "测试主角", hp: [10, 10], special: {} };
    initialStore.varTree = { 角色: {}, 世界: {}, 主角: {} };
    initialStore.time = 41;
    initialStore.pot = 7;
    initialStore.log = [];
    initGameStore(initialStore);
  };

  const runCase = async (reply) => {
    GAME_KEYS_SEED();
    const committed = vi.fn(() => ({}));
    const ctx = createPlayTurnContext(createMockAi([reply]), () => committed());
    const before = gameStore.getState().time;
    const result = await playTurn(ctx, "探索石阶");
    return { result, committed, timeAfter: gameStore.getState().time, timeBefore: before };
  };

  it("空串 output:[] —— 判败：时辰不动、不 commit、ok:false", async () => {
    const { result, timeAfter, timeBefore } = await runCase('{"output":[],"memory":"x"}');
    expect(result.ok).toBe(false);
    expect(String(result.error?.message || "")).toContain("天机空回");
    expect(timeAfter).toBe(timeBefore);
  });

  it("全空白 output —— 同样判败不耗时", async () => {
    const { result, timeAfter, timeBefore } = await runCase('{"output":["   "]}');
    expect(result.ok).toBe(false);
    expect(timeAfter).toBe(timeBefore);
  });

  it("AI 报错（chat 抛错）—— 判败回滚不耗时", async () => {
    GAME_KEYS_SEED();
    const committed = vi.fn(() => ({}));
    const ai = { chat: vi.fn(() => Promise.reject(new Error("接口爆炸"))) };
    const ctx = createPlayTurnContext(ai, () => committed());
    ctx.apiCfg = { ...ctx.apiCfg, maxRetries: 0 };
    const before = gameStore.getState().time;
    const result = await playTurn(ctx, "探索石阶");
    expect(result.ok).toBe(false);
    expect(gameStore.getState().time).toBe(before);
    expect(committed).not.toHaveBeenCalled();
  });

  it("只有结构化字段没正文（无 output 键）—— 判败不耗时", async () => {
    const { result, timeAfter, timeBefore } = await runCase('{"memory":"只有字段","delta":{"pot":3}}');
    expect(result.ok).toBe(false);
    expect(timeAfter).toBe(timeBefore);
    expect(gameStore.getState().pot).not.toBe(3);
  });

  it("只有标签没正文 —— 判败不耗时", async () => {
    const { result, timeAfter, timeBefore } = await runCase('{"output":["⟦好感+3⟧"]}');
    expect(result.ok).toBe(false);
    expect(timeAfter).toBe(timeBefore);
  });

  it("对照：正常正文 —— 照过账", async () => {
    const { result } = await runCase('{"output":["石阶旁的草叶轻轻摇动。"]}');
    expect(result.ok).not.toBe(false);
  });
});

describe("单调用默认模式 · 亲密场景落账与私密立绘门控", () => {
  const buildSingleCallHarness = ({ room, varTree, inv = [], companionState = {}, reply }) => {
    initGameStore({
      room,
      char: { name: "测试主角", gender: "男", hp: [10, 10], special: { 魅力: 5, 气运: 5 }, neigong: 0, waigong: 0 },
      varTree,
      time: 300,
      inv,
      flags: [],
      skills: [],
      companionState,
      questProgress: {},
      convo: [],
      log: [],
    });
    const chatCalls = [];
    const baseAi = createMockAi(Array.isArray(reply) ? reply : [reply]); // 传数组即可经默认提交管线连跑多回合
    const ai = {
      chat: vi.fn(async (msgs, opts) => {
        chatCalls.push({ msgs, opts });
        return baseAi.chat(msgs, opts);
      }),
    };
    const ctx = createPlayTurnContext(ai, commitRound);
    ctx.apiCfg = { ...ctx.apiCfg, extractionEnabled: false, judgePipelineEnabled: true };
    ctx.prompt = { ...ctx.prompt, room, varTree, inv, companionState, time: 300, nsfwOn: true };
    const baseCallDeps = ctx.callDeps;
    ctx.callDeps = () => ({
      ...baseCallDeps(),
      room: gameStore.getState().room,
      varTree: gameStore.getState().varTree,
      inv: gameStore.getState().inv,
      companionState: gameStore.getState().companionState,
      time: gameStore.getState().time,
      nsfwOn: true,
      setVarTree: gameActions.setVarTreeState,
      setRoom: gameActions.setRoom,
    });
    ctx.commitDeps = (turn) => ({
      ...turn,
      cmd: turn.cmd || "",
      time: gameStore.getState().time,
      room: gameStore.getState().room,
      char: gameStore.getState().char,
      inv: gameStore.getState().inv,
      skills: gameStore.getState().skills,
      dao: gameStore.getState().dao,
      flags: gameStore.getState().flags,
      questProgress: gameStore.getState().questProgress,
      companionState: gameStore.getState().companionState,
      convo: gameStore.getState().convo,
      isTalk: !!ctx.isTalk, // 搭话回合跟回合上下文（默认 false，与生产提交口径一致）
      talkTarget: ctx.talkTarget ?? turn.talkTarget ?? null,
      apiCfg: ctx.apiCfg,
      getGameState: () => gameStore.getState(),
      setVarTree: gameActions.setVarTreeState,
      setRoom: gameActions.setRoom,
      setChar: gameActions.setChar,
      setInv: gameActions.setInv,
      setFlags: gameActions.setFlags,
      setCompanionState: gameActions.setCompanionState,
      setTime: gameActions.setTime,
      setConvo: gameActions.setConvo,
      setPot: gameActions.setPot,
      setExp: gameActions.setExp,
      setDao: gameActions.setDao,
      setSkills: gameActions.setSkills,
      setQuestProgress: gameActions.setQuestProgress,
      addLog: () => {},
    });
    return { ctx, chatCalls };
  };

  it("extractionEnabled=false 默认单调用下，放行并确认执行的亲密动作写入闺房心账并切换私密立绘，离场/推时即退", async () => {
    const { npcDisplayArtUrl } = await import("../ui/art/art.js");
    const room = { name: "鱼定村", exits: [], npcs: [{ name: "苏唐", archetype: "gentle", intimacy: { threshold: 60 } }], items: [] };
    const varTree = { 角色: { 苏唐: { 好感度: 80 } }, 世界: {}, 主角: {} };
    const { ctx, chatCalls } = buildSingleCallHarness({
      room, varTree,
      reply: '{"output":["灶台边的烛影晃了两晃，她轻轻靠进你怀里。"],"intimateExecuted":"苏唐","intimateScene":{"stage":"warmup","posture":"她半坐在案边","attire":"外袍滑至肩头","freezeFrame":"指尖停在腰带结处"},"delta":{}}',
    });

    const res = await playTurn(ctx, "抱住苏唐亲吻她");
    expect(res.ok).toBe(true);
    const outgoingPrompt = chatCalls[0].msgs.map((m) => m.content).join("\n");
    expect(outgoingPrompt).toContain('"intimateExecuted":"苏唐"');
    expect(outgoingPrompt).toContain('"intimateScene":{"stage":"warmup / foreplay / early / mid_late / climax / afterglow 六选一"');

    const after = gameStore.getState();
    expect(after.time).toBe(301);
    expect(after.varTree?.世界?.私密现场).toMatchObject({
      npc: "苏唐", place: "鱼定村", stage: "warmup",
      posture: "她半坐在案边", attire: "外袍滑至肩头", freezeFrame: "指尖停在腰带结处",
    });
    const ledger = after.varTree?.角色?.["苏唐"]?.心账 || [];
    expect(ledger.at(-1)).toMatchObject({ tag: "恩", summary: "闺房温存", turn: 300, place: "鱼定村" });
    expectPrivateDisplay("苏唐", after, npcDisplayArtUrl("苏唐", { name: "苏唐" }, after));

    // 离开事发据点或时间继续推进 → 立刻退出私密立绘
    expect(decodeURIComponent(npcDisplayArtUrl("苏唐", { name: "苏唐" }, { ...after, room: { name: "打箭炉" } }))).toBe("/art/npc/苏唐.webp");
    expect(decodeURIComponent(npcDisplayArtUrl("苏唐", { name: "苏唐" }, { ...after, time: 302 }))).toBe("/art/npc/苏唐.webp");
  });

  it("单调用快照封顶：只过 2 级却说书人报 early，落账为 foreplay", async () => {
    const room = { name: "鱼定村", exits: [], npcs: [{ name: "元朵朵", archetype: "eccentric", intimacy: { threshold: 40 } }], items: [] };
    const varTree = { 角色: { 元朵朵: { 好感度: 30 } }, 世界: {}, 主角: {} };
    const { ctx } = buildSingleCallHarness({
      room, varTree,
      reply: '{"output":["她耳尖泛红，指尖却还勾着你的袖口。"],"intimateExecuted":"元朵朵","intimateScene":{"stage":"early","posture":"她半坐在案边","attire":"外袍滑至肩头","freezeFrame":"指尖停在腰带结处"},"delta":{}}',
    });

    const res = await playTurn(ctx, "伸手隔着衣服抚摸元朵朵");
    expect(res.ok).toBe(true);
    expect(gameStore.getState().varTree?.世界?.私密现场).toMatchObject({
      npc: "元朵朵", stage: "foreplay", posture: "她半坐在案边",
    });
  });

  it("经默认提交管线连跑「亲密回合 → 普通闲聊回合」：闲聊不推进时间、不写新心账，私密立绘也随这次提交立即回落（#966 Review）", async () => {
    const { npcDisplayArtUrl } = await import("../ui/art/art.js");
    const room = { name: "鱼定村", exits: [], npcs: [{ name: "苏唐", archetype: "gentle", intimacy: { threshold: 60 } }], items: [] };
    const varTree = { 角色: { 苏唐: { 好感度: 80 } }, 世界: {}, 主角: {} };
    const { ctx } = buildSingleCallHarness({
      room, varTree,
      reply: [
        '{"output":["灶台边的烛影晃了两晃，她轻轻靠进你怀里。"],"intimateExecuted":"苏唐","delta":{}}',
        '{"output":["苏唐望了望窗外，说怕是要落雪，叫你出门多添件衣裳。"],"delta":{}}',
      ],
    });

    expect((await playTurn(ctx, "抱住苏唐亲吻她")).ok).toBe(true);
    const mid = gameStore.getState();
    expectPrivateDisplay("苏唐", mid, npcDisplayArtUrl("苏唐", { name: "苏唐" }, mid));
    const ledgerLen = (mid.varTree?.角色?.苏唐?.心账 || []).length;

    ctx._trace = startTrace("play-turn-test-chat"); // 第二回合换一条新的回合轨迹（上一条已 DONE）
    ctx.isTalk = true; // 搭话回合：与生产口径一致由回合上下文携带
    ctx.talkTarget = "苏唐";
    expect((await playTurn(ctx, "苏唐，今天天气怎么样？", { talk: true, isTalk: true, talkTarget: "苏唐" })).ok).toBe(true);
    const after = gameStore.getState();
    // 闲聊回合不推进游戏时间、也没写新的心账条目——旧判据下立绘会一直卡在私密
    expect(after.time).toBe(mid.time);
    const ledger = after.varTree?.角色?.苏唐?.心账 || [];
    expect(ledger.length).toBe(ledgerLen);
    expect(ledger.at(-1)).toMatchObject({ summary: "闺房温存" });
    // 绑定「最近一次已提交回合」：这次普通提交后立绘立即回落，私密现场标记已清
    expect(decodeURIComponent(npcDisplayArtUrl("苏唐", { name: "苏唐" }, after))).toBe("/art/npc/苏唐.webp");
    expect(after.varTree.世界.私密现场).toBeNull();
  });

  it("普通谈论双修话题但未实际执行亲密时，不写闺房心账、不切私密立绘", async () => {
    const { npcDisplayArtUrl } = await import("../ui/art/art.js");
    const room = { name: "鱼定村", exits: [], npcs: [{ name: "苏唐", archetype: "gentle", intimacy: { threshold: 60 } }], items: [] };
    const varTree = { 角色: { 苏唐: { 好感度: 80 } }, 世界: {}, 主角: {} };
    const { ctx } = buildSingleCallHarness({
      room, varTree,
      reply: '{"output":["苏唐眨眨眼，把茶盏推过来：「不过是江湖传闻罢了，少听那些话本。」"],"delta":{}}',
    });

    const res = await playTurn(ctx, "苏唐，何谓双修？");
    expect(res.ok).toBe(true);

    const after = gameStore.getState();
    expect(after.varTree?.角色?.["苏唐"]?.心账 || []).toHaveLength(0);
    expect(decodeURIComponent(npcDisplayArtUrl("苏唐", { name: "苏唐" }, after))).toBe("/art/npc/苏唐.webp");
  });

  it("身上有卡但这一句没说用卡：不替玩家亮卡，照常婉拒，卡还在", async () => {
    const { INTIMATE_TICKET_NAME } = await import("../domain/rules/npc/goldenEgg.js");
    const room = { name: "鱼定村", exits: [], npcs: [{ name: "苏唐", archetype: "gentle", intimacy: { threshold: 60 } }], items: [] };
    const varTree = { 角色: { 苏唐: { 好感度: 10 } }, 世界: {}, 主角: {} };
    const ticket = { id: "t1", name: INTIMATE_TICKET_NAME, category: "misc" };
    const h = buildSingleCallHarness({ room, varTree, inv: [ticket], reply: '{"output":["她别过脸去。"],"delta":{}}' });
    await playTurn(h.ctx, "抱住苏唐亲吻她");
    const outgoingPrompt = h.chatCalls[0].msgs.map((m) => m.content).join("\n");
    expect(outgoingPrompt).not.toContain('"intimateScene"');
    expect(gameStore.getState().inv.some((i) => i?.name === INTIMATE_TICKET_NAME)).toBe(true);
    expect(gameStore.getState().log.some((l) => String(l?.text || "").includes("无人能拒"))).toBe(false);
  });

  it("单调用凭卡强开：出站提示词含强开授权；正文拒斥（未确认执行）不焚卡不落心账，确认执行才焚卡落账", async () => {
    const { INTIMATE_TICKET_NAME } = await import("../domain/rules/npc/goldenEgg.js");
    const room = { name: "鱼定村", exits: [], npcs: [{ name: "苏唐", archetype: "gentle", intimacy: { threshold: 60 } }], items: [] };
    const varTree = { 角色: { 苏唐: { 好感度: 10 } }, 世界: {}, 主角: {} };
    const ticket = { id: "t1", name: INTIMATE_TICKET_NAME, category: "misc" };

    // 1) 正文拒斥（无 intimateExecuted）→ 提示词收到强开授权，但背包保住一次卡且无闺房心账
    const refused = buildSingleCallHarness({
      room, varTree, inv: [ticket],
      reply: '{"output":["她别过脸去推开你的肩，终究没成。"],"delta":{}}',
    });
    const res1 = await playTurn(refused.ctx, "抱住苏唐亲吻她（亮出「女眷一次卡·不可拒绝」）");
    expect(res1.ok).toBe(true);
    const outgoingPrompt = refused.chatCalls[0].msgs.map((m) => m.content).join("\n");
    expect(outgoingPrompt).toContain("凭「女眷一次卡·不可拒绝」强开");
    expect(gameStore.getState().inv.some((i) => i.name === INTIMATE_TICKET_NAME)).toBe(true);
    expect(gameStore.getState().varTree?.角色?.["苏唐"]?.心账 || []).toHaveLength(0);

    // 2) 正文确认执行（intimateExecuted: "苏唐"）→ 焚卡 + 写闺房被迫
    const confirmed = buildSingleCallHarness({
      room, varTree, inv: [ticket],
      reply: '{"output":["金线化入灯影，她咬唇垂睫，终是顺从地靠入你怀中。"],"intimateExecuted":"苏唐","delta":{}}',
    });
    const res2 = await playTurn(confirmed.ctx, "抱住苏唐亲吻她（亮出「女眷一次卡·不可拒绝」）");
    expect(res2.ok).toBe(true);
    expect(gameStore.getState().inv.some((i) => i.name === INTIMATE_TICKET_NAME)).toBe(false);
    expect(gameStore.getState().varTree?.角色?.["苏唐"]?.心账?.at(-1)).toMatchObject({ summary: "闺房被迫", turn: 300 });
  });

  it("真实化形同伴 companionNpcEntry（雪豹/白栖雪）：心账落雪豹键下，立绘切至白栖雪·私密_深夜温柔，离场/推时复原", async () => {
    const { npcDisplayArtUrl } = await import("../ui/art/art.js");
    const { companionNpcEntry, migrateCompanionState } = await import("../domain/rules/companion/companion.js");
    const companionState = migrateCompanionState({
      snowLeopard: { unlocked: true, form: "human", humanName: "白栖雪", data: { name: "白栖雪", id: "comp_snow", levelCap: 4 } },
    });
    const entry = companionNpcEntry(companionState, "snowLeopard", { party: true });
    expect(entry.name).toBe("雪豹");
    expect(entry.displayName).toBe("白栖雪");

    const room = { name: "鱼定村", exits: [], npcs: [entry], items: [] };
    const varTree = { 角色: { 雪豹: { 好感度: 90 } }, 世界: {}, 主角: {} };
    const { ctx } = buildSingleCallHarness({
      room, varTree, companionState,
      reply: '{"output":["银发滑落肩头，白栖雪静静依偎进你怀中。"],"intimateExecuted":"白栖雪","delta":{}}',
    });

    const res = await playTurn(ctx, "抱住白栖雪亲吻她");
    expect(res.ok).toBe(true);

    const after = gameStore.getState();
    expect(after.varTree?.角色?.["雪豹"]?.心账?.at(-1)).toMatchObject({ summary: "闺房温存", turn: 300, place: "鱼定村" });
    expectPrivateDisplay("白栖雪", after, npcDisplayArtUrl("雪豹", entry, after));

    // 离场或继续推进时间 → 退出私密立绘，回落非私密形态
    expect(decodeURIComponent(npcDisplayArtUrl("雪豹", entry, { ...after, room: { name: "打箭炉" } }))).not.toContain("私密_");
    expect(decodeURIComponent(npcDisplayArtUrl("雪豹", entry, { ...after, time: 302 }))).not.toContain("私密_");
  });

  it("双调用判官模式：intake 传人名「白栖雪」时归一化为「雪豹」，handleIntimate 正常落闺房心账并切私密立绘", async () => {
    const { npcDisplayArtUrl } = await import("../ui/art/art.js");
    const { companionNpcEntry, migrateCompanionState } = await import("../domain/rules/companion/companion.js");
    const companionState = migrateCompanionState({
      snowLeopard: { unlocked: true, form: "human", humanName: "白栖雪", data: { name: "白栖雪", id: "comp_snow", levelCap: 4 } },
    });
    const entry = companionNpcEntry(companionState, "snowLeopard", { party: true });
    const room = { name: "鱼定村", exits: [], npcs: [entry], items: [] };
    const varTree = { 角色: { 雪豹: { 好感度: 90 } }, 世界: {}, 主角: {} };
    initGameStore({
      room,
      char: { name: "测试主角", gender: "男", hp: [10, 10], special: { 魅力: 5, 气运: 5 }, neigong: 0, waigong: 0 },
      varTree,
      time: 300,
      inv: [],
      flags: [],
      skills: [],
      companionState,
      questProgress: {},
      convo: [],
      log: [],
    });

    const intakeJson = JSON.stringify({
      read: "抱住白栖雪亲吻她",
      refIds: [],
      actions: [{ kind: "free_act", target: "白栖雪", item: "无", itemId: "", direction: "none", condition: "无", condition_text: "", stance: "casual", outcome: "无", risk: "无", confidence: 0.9, text: "抱住白栖雪亲吻她", useKind: "", intimateLevel: "kiss" }],
      proposals: [],
    });
    const ai = {
      chat: vi.fn(async (msgs, opts) => {
        const text = String(opts?.systemPrompt || "") + "\n" + (msgs || []).map((m) => String(typeof m === "string" ? m : (m?.content ?? m?.text ?? ""))).join("\n");
        if (text.includes("听意员")) return { text: intakeJson };
        return { text: '银发倾落肩头，白栖雪垂眸顺从地靠进你怀里。\n---SEAL---\n{"fills":{},"respondedNpcs":["雪豹"],"spontaneousPact":null}' };
      }),
    };

    const { buildPresence } = await import("./prompt/index.js");
    const ctx = createPlayTurnContext(ai, commitRound);
    ctx.memory = null;
    ctx.apiCfg = { ...ctx.apiCfg, extractionEnabled: true, judgePipelineEnabled: true, streamEnabled: false, extractionModel: "e" };
    ctx.prompt = { ...ctx.prompt, apiCfg: ctx.apiCfg, buildPresence, room, varTree, companionState, time: 300, nsfwOn: true };
    const baseCallDeps = ctx.callDeps;
    ctx.callDeps = () => ({
      ...baseCallDeps(),
      apiCfg: ctx.apiCfg,
      room: gameStore.getState().room,
      varTree: gameStore.getState().varTree,
      companionState: gameStore.getState().companionState,
      time: gameStore.getState().time,
      nsfwOn: true,
      setVarTree: gameActions.setVarTreeState,
      setRoom: gameActions.setRoom,
    });
    ctx.commitDeps = (turn) => ({
      ...turn,
      cmd: "抱住白栖雪亲吻她",
      time: gameStore.getState().time,
      room: gameStore.getState().room,
      char: gameStore.getState().char,
      inv: gameStore.getState().inv,
      skills: gameStore.getState().skills,
      dao: gameStore.getState().dao,
      flags: gameStore.getState().flags,
      questProgress: gameStore.getState().questProgress,
      companionState: gameStore.getState().companionState,
      convo: gameStore.getState().convo,
      isTalk: false,
      apiCfg: ctx.apiCfg,
      getGameState: () => gameStore.getState(),
      setVarTree: gameActions.setVarTreeState,
      setRoom: gameActions.setRoom,
      setChar: gameActions.setChar,
      setInv: gameActions.setInv,
      setFlags: gameActions.setFlags,
      setCompanionState: gameActions.setCompanionState,
      setTime: gameActions.setTime,
      setConvo: gameActions.setConvo,
      setPot: gameActions.setPot,
      setExp: gameActions.setExp,
      setDao: gameActions.setDao,
      setSkills: gameActions.setSkills,
      setQuestProgress: gameActions.setQuestProgress,
      addLog: () => {},
    });

    const res = await playTurn(ctx, "抱住白栖雪亲吻她");
    expect(res.ok).toBe(true);

    const after = gameStore.getState();
    expect(after.varTree?.角色?.["雪豹"]?.心账?.at(-1)).toMatchObject({ summary: "闺房温存", turn: 300, place: "鱼定村" });
    expectPrivateDisplay("白栖雪", after, npcDisplayArtUrl("雪豹", entry, after));
  });

  // #966 Review：双调用模式的私密现场标记只认「判官已执行 + 受控 NPC 一致」，不看凭卡有无
  const runDualIntimate = async ({ affection, inv = [], world = {}, action = {}, human = false }) => {
    const { companionNpcEntry, migrateCompanionState } = await import("../domain/rules/companion/companion.js");
    const companionState = migrateCompanionState({
      snowLeopard: { unlocked: true, form: "human", humanName: "白栖雪", data: { name: "白栖雪", id: "comp_snow", levelCap: 4 } },
    });
    // human：用常人苏唐（凭卡只对非兽身生效）；默认用雪豹人形
    const entry = human ? { name: "苏唐", archetype: "gentle", intimacy: { threshold: 60 } } : companionNpcEntry(companionState, "snowLeopard", { party: true });
    const who = human ? "苏唐" : "白栖雪";
    const room = { name: "鱼定村", exits: [], npcs: [entry], items: [] };
    const varTree = { 角色: { [human ? "苏唐" : "雪豹"]: { 好感度: affection } }, 世界: { ...world }, 主角: {} };
    initGameStore({
      room, varTree, time: 300, inv, flags: [], skills: [], companionState, questProgress: {}, convo: [], log: [],
      char: { name: "测试主角", gender: "男", hp: [10, 10], special: { 魅力: 5, 气运: 5 }, neigong: 0, waigong: 0 },
    });
    const intakeJson = JSON.stringify({
      read: `抱住${who}亲吻她`, refIds: [], proposals: [],
      actions: [{ kind: "free_act", target: who, item: "无", itemId: "", direction: "none", condition: "无", condition_text: "", stance: "casual", outcome: "无", risk: "无", confidence: 0.9, text: `抱住${who}亲吻她`, useKind: "", intimateLevel: "kiss", ...action }],
    });
    const ai = {
      chat: vi.fn(async (msgs, opts) => {
        const text = String(opts?.systemPrompt || "") + "\n" + (msgs || []).map((m) => String(typeof m === "string" ? m : (m?.content ?? m?.text ?? ""))).join("\n");
        if (text.includes("听意员")) return { text: intakeJson };
        return { text: `${who}垂眸顺从地靠进你怀里。\n---SEAL---\n{"fills":{},"respondedNpcs":["${human ? "苏唐" : "雪豹"}"],"spontaneousPact":null,"intimateScene":{"stage":"warmup","posture":"她半坐在案边","attire":"外袍滑至肩头","freezeFrame":"指尖停在腰带结处"}}` };
      }),
    };
    const { buildPresence } = await import("./prompt/index.js");
    const ctx = createPlayTurnContext(ai, commitRound);
    ctx.memory = null;
    ctx.apiCfg = { ...ctx.apiCfg, extractionEnabled: true, judgePipelineEnabled: true, streamEnabled: false, extractionModel: "e" };
    ctx.prompt = { ...ctx.prompt, apiCfg: ctx.apiCfg, buildPresence, room, varTree, companionState, time: 300, nsfwOn: true };
    const baseCallDeps = ctx.callDeps;
    const g = () => gameStore.getState();
    ctx.callDeps = () => ({
      ...baseCallDeps(), apiCfg: ctx.apiCfg, room: g().room, varTree: g().varTree, inv: g().inv, companionState: g().companionState,
      time: g().time, nsfwOn: true, setVarTree: gameActions.setVarTreeState, setRoom: gameActions.setRoom,
    });
    ctx.commitDeps = (turn) => ({
      ...turn, cmd: `抱住${who}亲吻她${inv.some((i) => i?.name === "女眷一次卡·不可拒绝") ? "（亮出「女眷一次卡·不可拒绝」）" : ""}`, time: g().time, room: g().room, char: g().char, inv: g().inv, skills: g().skills, dao: g().dao,
      flags: g().flags, questProgress: g().questProgress, companionState: g().companionState, convo: g().convo, isTalk: false,
      apiCfg: ctx.apiCfg, getGameState: () => g(),
      setVarTree: gameActions.setVarTreeState, setRoom: gameActions.setRoom, setChar: gameActions.setChar, setInv: gameActions.setInv,
      setFlags: gameActions.setFlags, setCompanionState: gameActions.setCompanionState, setTime: gameActions.setTime,
      setConvo: gameActions.setConvo, setPot: gameActions.setPot, setExp: gameActions.setExp, setDao: gameActions.setDao,
      setSkills: gameActions.setSkills, setQuestProgress: gameActions.setQuestProgress, addLog: () => {},
    });
    const res = await playTurn(ctx, `抱住${who}亲吻她${inv.some((i) => i?.name === "女眷一次卡·不可拒绝") ? "（亮出「女眷一次卡·不可拒绝」）" : ""}`);
    return { res, entry, after: g(), ctx };
  };

  it("双调用：存档已有 null 现场标记后，达阈值免票亲密（判官执行）仍写标记并切私密立绘", async () => {
    const { npcDisplayArtUrl } = await import("../ui/art/art.js");
    const { res, entry, after } = await runDualIntimate({ affection: 90, world: { 私密现场: null } });
    expect(res.ok).toBe(true);
    expect(after.inv.some((it) => (it?.name || it) === "女眷一次卡·不可拒绝")).toBe(false); // 全程无凭卡
    expect(after.varTree.世界.私密现场).toMatchObject({
      npc: "雪豹", place: "鱼定村", turn: 300, stage: "warmup",
      posture: "她半坐在案边", attire: "外袍滑至肩头", freezeFrame: "指尖停在腰带结处",
    });
    expectPrivateDisplay("白栖雪", after, npcDisplayArtUrl("雪豹", entry, after));
  });

  it("双调用：带凭卡的亲密动作前提未成、被判官跳过时，不写现场标记、不切私密立绘", async () => {
    const { npcDisplayArtUrl } = await import("../ui/art/art.js");
    const ticket = { id: "tk", name: "女眷一次卡·不可拒绝", category: "misc" };
    // 对照：前提成立时凭卡放行、判官执行 → 切私密（证明凭卡这条路在本夹具里是通的）
    const ok = await runDualIntimate({ human: true, affection: 10, inv: [ticket] });
    expect(ok.after.varTree.世界.私密现场).toMatchObject({ npc: "苏唐" });
    // 前提未成（遇敌却没遇敌）→ 判官跳过：verdict 不焚卡，旧逻辑却因 deps 兜底 ticket 误写标记
    const { after, entry } = await runDualIntimate({
      human: true, affection: 10, inv: [ticket],
      action: { condition: "遇敌", condition_text: "要是碰上" },
    });
    expect(after.varTree.世界.私密现场 ?? null).toBeNull();
    expect(decodeURIComponent(npcDisplayArtUrl("苏唐", entry, after))).not.toContain("私密_");
  });
});
