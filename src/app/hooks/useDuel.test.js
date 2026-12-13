import { describe, expect, it, vi } from "vitest";
import { bindTurnRuntime } from "../../features/turnRuntime.js";
import { getTurnContext, PHASE, turnMonitor, withTurnContext } from "../../infra/turnMonitor.js";
bindTurnRuntime({ getTurnContext, PHASE, turnMonitor, withTurnContext });
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createTurnStaleCheck } from "./useUndo.js";
import { consumeDuelRequest, duelInviteLine, narrateDuelInBackground, openDuelAfterNarration, useDuel } from "./useDuel.js";
import { GAME_KEYS, gameActions, gameStore, initGameStore } from "../../store/gameStore.js";
import { registerRuntime, resetRuntime } from "../runtime/gameRuntime.js";
import { setMartialV2 } from "../../domain/rules/combat/martialScale.js";
import { ensureMartialV2 } from "../../domain/rules/combat/martialMigrateV2.js";

function freshStore(overrides) {
  const original = structuredClone(gameStore.getState());
  const initial = Object.fromEntries(GAME_KEYS.map((key) => [key, null]));
  initGameStore({ ...initial, ...overrides });
  return () => initGameStore(original);
}

describe("duel invitation", () => {
  it("writes one short system line and opens the confirmation without an AI turn", async () => {
    const npc = { name: "才旦" };
    const addLog = vi.fn();
    const setDuelPending = vi.fn();
    await expect(openDuelAfterNarration({ addLog, setDuelPending, isStale: () => false }, npc)).resolves.toBe(true);
    const [[entries]] = addLog.mock.calls;
    expect(entries).toHaveLength(1);
    expect(entries[0].t).toBe("sys");
    expect(entries[0].text).toContain("才旦");
    expect(entries[0].text.trim().length).toBeLessThanOrEqual(50);
    expect(setDuelPending).toHaveBeenCalledWith(npc);
  });

  it("does not open the duel banner when rollback invalidates the turn", async () => {
    const turnGenerationRef = { current: 0 };
    const isStale = createTurnStaleCheck(turnGenerationRef);
    turnGenerationRef.current += 1;
    const setDuelPending = vi.fn();
    await expect(openDuelAfterNarration({ addLog: vi.fn(), setDuelPending, isStale }, { name: "守门人" })).resolves.toBe(false);
    expect(setDuelPending).not.toHaveBeenCalled();
  });
});

describe("AI duel request consumption", () => {
  const npc = { name: "才旦" };
  const makeOptions = (overrides = {}) => ({
    opts: {}, isStale: () => false, isTalk: false, interactMode: "action",
    recognize: vi.fn(), setActiveTarget: vi.fn(), setDuelPending: vi.fn(),
    ...overrides,
  });

  it("recognizes the present NPC, selects it, and opens the confirmation bar", () => {
    const options = makeOptions();
    expect(consumeDuelRequest({ ok: true, duelRequest: npc }, options)).toBe(true);
    expect(options.recognize).toHaveBeenCalledWith(npc);
    expect(options.setActiveTarget).toHaveBeenCalledWith(npc.name);
    expect(options.setDuelPending).toHaveBeenCalledWith(npc);
  });

  it("records recognition through the feature context", () => {
    const setVarTree = vi.fn();
    registerRuntime({ setVarTree });
    const options = makeOptions({ recognize: undefined });
    try {
      expect(consumeDuelRequest({ ok: true, duelRequest: npc }, options)).toBe(true);
      expect(setVarTree).toHaveBeenCalledWith(expect.any(Function));
    } finally {
      resetRuntime();
    }
  });

  it("ignores talk, whisper, stale, and settle results", () => {
    const ignored = [
      [{ ok: true, duelRequest: npc }, makeOptions({ isTalk: true })],
      [{ ok: true, duelRequest: npc }, makeOptions({ interactMode: "whisper" })],
      [{ ok: true, duelRequest: npc }, makeOptions({ isStale: () => true })],
      [{ ok: true, duelRequest: npc }, makeOptions({ opts: { settle: true } })],
      [{ ok: true, duelRequest: npc }, makeOptions({ opts: { settleKind: "duel_invite" } })],
      [{ ok: false, duelRequest: npc }, makeOptions()],
    ];
    for (const [result, options] of ignored) {
      expect(consumeDuelRequest(result, options)).toBe(false);
      expect(options.recognize).not.toHaveBeenCalled();
      expect(options.setActiveTarget).not.toHaveBeenCalled();
      expect(options.setDuelPending).not.toHaveBeenCalled();
    }
  });
});

describe("duel battle report", () => {
  function setup(narrator) {
    const npc = { name: "才旦", levelCap: 1 };
    const restoreStore = freshStore({
      room: { name: "鱼定村", npcs: [npc], items: [] },
      char: { name: "测试主角", hp: [10, 10], special: { 气运: 5 } },
      varTree: { 角色: {}, 世界: {} },
      pot: 0, inv: [], skills: [], flags: [], questProgress: {}, time: 1, log: [],
    });
    const addLog = vi.fn((entries) => gameActions.setLog((log) => [...(log || []), ...entries]));
    const act = vi.fn();
    registerRuntime({ setVarTree: gameActions.setVarTreeState, addLog });
    const aiSummarizeFact = vi.fn();
    const handlers = {};
    function Harness() {
      Object.assign(handlers, useDuel({
        act, addLog, duelPending: null,
        setActiveTarget: vi.fn(), setDuelPending: vi.fn(), setDuelingNpc: vi.fn(),
        duelingNpc: npc, pendingQuestBranch: null, noteAction: vi.fn(), jotNote: vi.fn(),
        aiSummarizeFact, setPendingQuestBranch: vi.fn(), captureUndo: vi.fn(),
        turnGenerationRef: { current: 0 }, narrator,
      }));
      return null;
    }
    renderToStaticMarkup(createElement(Harness));
    return { handlers, act, addLog, restoreStore, aiSummarizeFact };
  }

    it("logs the system fact lines before settlement rewards and never starts an AI turn", () => {
    const { handlers, act, addLog, restoreStore } = setup({ canAsk: () => false });
    try {
      handlers.duelFinishHandler("win", null, [{ round: 1, teamText: "一招既定" }], null, [], null, []);
      expect(act).not.toHaveBeenCalled();
      const logs = addLog.mock.calls.flatMap(([entries]) => entries || []);
      const texts = logs.map((entry) => entry.text);
      const rIdx = texts.findIndex((text) => text.includes("第1回合"));
      const endIdx = texts.findIndex((text) => /^\s*结局/.test(text));
      const potIdx = texts.findIndex((text) => text.includes("潜能"));
      const settleIdx = texts.findIndex((text) => text.includes("战斗结算"));
      const resultIdx = texts.findIndex((text) => text.includes("【战果】"));
      expect(rIdx).toBeGreaterThan(-1);
      expect(endIdx).toBeGreaterThan(rIdx);
      expect(potIdx).toBeGreaterThan(endIdx);
      expect(settleIdx).toBeGreaterThan(potIdx);
      expect(resultIdx).toBeGreaterThan(settleIdx);
      // 战后四段：结局事实行不再挂回填槽，结局描写与战果叙事都锚在【战果】行之后
      expect(logs[endIdx].fillKey).toBeUndefined();
      expect(logs[endIdx].fillSlot).toBeUndefined();
      expect(logs[resultIdx].fillSlots).toEqual(["end", "result"]);
      expect(logs[resultIdx].fillSlot).toBe("result");
      // Review：日志流把「有 fillKey、无 fillSlot」的非描写行当流式占位、按 fillKey 出渲染键——
      // 同一批战报里不得有这种形状，否则结局行与【战果】行撞键、结局重复渲染
      const streamShaped = logs.filter((e) => e.fillKey && !e.fillProse && e.fillSlot == null);
      expect(streamShaped).toEqual([]);
    } finally {
      restoreStore();
    }
  });

  it("十七功开启：历练所得化入修为排在逐回合战报与结算账卡之后、【战果】之前", () => {
    const { handlers, restoreStore } = setup({ canAsk: () => false });
    setMartialV2(true);
    try {
      const char = ensureMartialV2({ name: "测试主角", hp: [10, 10], special: { 体魄: 6, 根骨: 5, 身法: 7, 悟性: 4, 气运: 5 } }, { isNew: true, skills: [] }).char;
      gameStore.setState({ char });
      handlers.duelFinishHandler("lose", null, [{ round: 1, teamText: "一招既定" }], null, [], [0, 10], []);
      const texts = (gameStore.getState().log || []).map((entry) => entry.text || "");
      const rIdx = texts.findIndex((text) => text.includes("第1回合"));
      const settleIdx = texts.findIndex((text) => text.includes("战斗结算"));
      const sinkIdx = texts.findIndex((text) => text.includes("历练所得化入修为"));
      const resultIdx = texts.findIndex((text) => text.includes("【战果】"));
      expect(sinkIdx).toBeGreaterThan(-1);
      expect(sinkIdx).toBeGreaterThan(rIdx);
      expect(sinkIdx).toBeGreaterThan(settleIdx);
      expect(resultIdx).toBeGreaterThan(sinkIdx);
    } finally {
      setMartialV2(false);
      restoreStore();
    }
  });

  it("asks for the fact summary inside the battle report instead of a separate call", async () => {
    const ask = vi.fn(async () => '{"rounds":["拳风扑面。"],"ending":"才旦认输。","summary":"你与才旦切磋得胜"}');
    const { handlers, restoreStore, aiSummarizeFact } = setup({ canAsk: () => true, ask });
    const setVarTree = vi.fn(gameActions.setVarTreeState);
    registerRuntime({ setVarTree });
    try {
      handlers.duelFinishHandler("win", null, [{ round: 1, teamText: "一招既定" }], null, [], null, []);
      await vi.waitFor(() => expect(ask).toHaveBeenCalledTimes(1));
      expect(ask.mock.calls[0][0]).toContain('"summary"');
      expect(aiSummarizeFact).not.toHaveBeenCalled();
      await vi.waitFor(() => expect(gameStore.getState().log.some((entry) => entry.fillProse)).toBe(true));
      await vi.waitFor(() => expect(setVarTree).toHaveBeenCalled());
    } finally {
      restoreStore();
    }
  });

  it("inserts the AI lines under their system rows when the narration arrives", async () => {
    let release;
    const ask = vi.fn(() => new Promise((resolve) => { release = resolve; }));
    const { handlers, restoreStore } = setup({ canAsk: () => true, ask });
    try {
      handlers.duelFinishHandler("win", null, [{ round: 1, teamText: "一招既定" }], null, [], null, []);
      gameActions.setLog((log) => [...log, { t: "cmd", text: "> 下一场" }]);
      release('{"rounds":["拳风扑面，才旦侧身不及。"],"ending":"才旦抱拳认输。"}');
      await vi.waitFor(() => expect(gameStore.getState().log.some((entry) => entry.fillProse)).toBe(true));
      const texts = gameStore.getState().log.map((entry) => entry.text.trim());
      const round = texts.findIndex((text) => text.startsWith("第1回合"));
      // BATTLE-2 回填覆盖：描写占原位，带点数的账行收折到其下
      expect(texts[round - 1]).toBe("拳风扑面，才旦侧身不及。");
      expect(gameStore.getState().log[round].folded).toBe(true);
      expect(texts.indexOf("才旦抱拳认输。")).toBeLessThan(texts.indexOf("> 下一场"));
    } finally {
      restoreStore();
    }
  });
  it("① 结算账与【战果】 → ② 收场一段（模型多给的 result 不再并插第二段） → ③ 市井恶行收场 → ④ 同伴搭话；AI 晚到也只落锚点不插队", async () => {
    let release;
    const ask = vi.fn(() => new Promise((resolve) => { release = resolve; }));
    const { handlers, restoreStore } = setup({ canAsk: () => true, ask });
    try {
      handlers.duelFinishHandler("lose", null, [{ round: 1, teamText: "一招既定" }], null, [], null, []);
      // AI 还没回来时，市井恶行收场与同伴搭话已先后追加到日志末尾
      gameActions.setLog((log) => [...log,
        { t: "sys", text: "  ⚠ 市井恶行收场：泼皮扬长而去" },
        { t: "desc", text: "  夏明珠：「下回我替你挡着。」" }]);
      release('{"rounds":["拳风扑面。"],"ending":"尘埃落定，你伏在青石板上。","result":"这一场你败了，周身气血耗尽。"}');
      await vi.waitFor(() => expect(gameStore.getState().log.some((e) => e.fillProse)).toBe(true));
      const texts = gameStore.getState().log.map((e) => String(e.text || "").trim());
      const at = (needle) => texts.findIndex((t) => t.includes(needle));
      const settle = at("战斗结算"), verdict = at("【战果】"), ending = at("尘埃落定"), result = at("这一场你败了");
      const crime = at("市井恶行收场"), companion = at("夏明珠：");
      expect(settle).toBeGreaterThan(-1);
      expect(verdict).toBeGreaterThan(settle);   // ① 结算账 → 【战果】
      expect(ending).toBeGreaterThan(verdict);   // ② 收场描写在结算之后
      expect(result).toBe(-1);                   // ② 只落一段收场，不再另插一段战果叙事
      expect(crime).toBeGreaterThan(ending);     // ③ 恶行收场在正文回填之后
      expect(companion).toBeGreaterThan(crime);  // ④ 同伴搭话最后
    } finally {
      restoreStore();
    }
  });

});

describe("战后四段铁序（含异步回填）", () => {
  it("一个锚点挂多槽：按槽序插回，缺哪槽跳哪槽；锚点自身不折叠", async () => {
    const { insertBackfill } = await import("../../domain/rules/log/backfill.js");
    const log = [{ t: "sys", text: "  【战果】你败了", fillKey: "k", fillSlots: ["end", "result"] }, { t: "sys", text: "  恶行收场" }];
    const both = insertBackfill(log, "k", { end: "结局描写", result: "战果描写" }).map((e) => e.text.trim());
    expect(both).toEqual(["【战果】你败了", "结局描写", "战果描写", "恶行收场"]);
    const onlyResult = insertBackfill(log, "k", { result: "战果描写" }).map((e) => e.text.trim());
    expect(onlyResult).toEqual(["【战果】你败了", "战果描写", "恶行收场"]);
  });
});

describe("narrateDuelInBackground", () => {
  const rounds = [{ round: 1, text: "你一拳直捣中宫，老孙侧身没能卸开" }];
  const factLog = [{ t: "sys", text: "  第1回合", fillKey: "k", fillSlot: 0 }, { t: "sys", text: "  结局 胜", fillKey: "k", fillSlot: "end" }];
  const applied = (setLog) => setLog.mock.calls[0][0](factLog);

  it("leaves the log alone when the AI fails and no phrase text exists", async () => {
    const setLog = vi.fn();
    await expect(narrateDuelInBackground("k", [], { outcomeText: "胜" }, { canAsk: () => true, ask: async () => null, setLog })).resolves.toBe(false);
    expect(setLog).not.toHaveBeenCalled();
  });

  it("falls back to phrase-pool lines without an API key", async () => {
    const setLog = vi.fn();
    const ask = vi.fn();
    await expect(narrateDuelInBackground("k", rounds, { outcomeText: "胜" }, { canAsk: () => false, ask, setLog })).resolves.toBe("phrase");
    expect(ask).not.toHaveBeenCalled();
    expect(applied(setLog).map((entry) => entry.text)).toEqual(["  第1回合", "  你一拳直捣中宫，老孙侧身没能卸开", "  结局 胜"]);
  });

  it("falls back to phrase-pool lines when the AI call throws", async () => {
    const setLog = vi.fn();
    await expect(narrateDuelInBackground("k", rounds, {}, { canAsk: () => true, ask: async () => { throw new Error("down"); }, setLog })).resolves.toBe("phrase");
    expect(applied(setLog)[1].fillProse).toBe(true);
  });

  it("waits for a live stream before inserting phrase-pool lines", async () => {
    let log = [...factLog, { t: "desc", text: "  ▌", streaming: true }];
    let calls = 0;
    const setLog = (fn) => {
      if (++calls === 2) log = log.map((entry) => ({ ...entry, streaming: false }));
      log = fn(log);
    };
    await expect(narrateDuelInBackground("k", rounds, {}, { canAsk: () => false, setLog, retryMs: 0 })).resolves.toBe("phrase");
    expect(calls).toBe(2);
    expect(log.map((entry) => entry.text)).toEqual(["  第1回合", "  你一拳直捣中宫，老孙侧身没能卸开", "  结局 胜", "  ▌"]);
  });

  it("saves the fact summary from the same reply", async () => {
    const setLog = vi.fn();
    const saveSummary = vi.fn();
    const ask = async () => '{"rounds":["拳来脚往。"],"ending":"收势。","summary":"你与老孙切磋得胜"}';
    await expect(narrateDuelInBackground("k", rounds, { factId: "f1" }, { canAsk: () => true, ask, setLog, saveSummary })).resolves.toBe("ai");
    expect(saveSummary).toHaveBeenCalledWith("f1", "你与老孙切磋得胜");
  });

  it("keeps the structured summary when the report fails", async () => {
    const saveSummary = vi.fn();
    await narrateDuelInBackground("k", rounds, { factId: "f1" }, { canAsk: () => true, ask: async () => null, setLog: vi.fn(), saveSummary, retryMs: 0 });
    expect(saveSummary).not.toHaveBeenCalled();
  });

  it("prefers AI prose when it parses", async () => {
    const setLog = vi.fn();
    const ask = async () => JSON.stringify({ rounds: ["拳风呼呼"], ending: "老孙认输" });
    await expect(narrateDuelInBackground("k", rounds, {}, { canAsk: () => true, ask, setLog })).resolves.toBe("ai");
    expect(applied(setLog).map((entry) => entry.text)).toEqual(["  第1回合", "  拳风呼呼", "  结局 胜", "  老孙认输"]);
  });
});

describe("端详门槛", () => {
  function setupGate(storeOverrides = {}, npcInit) {
    const npc = npcInit || { name: "才旦", id: "caidan", levelCap: 1 };
    const restoreStore = freshStore({
      room: { name: "鱼定村", npcs: [npc], items: [] },
      char: { name: "测试主角", hp: [10, 10] },
      varTree: { 角色: {}, 世界: {} },
      pot: 0, inv: [], skills: [], flags: [], questProgress: {}, time: 1, log: [],
      ...storeOverrides,
    });
    const addLog = vi.fn();
    const act = vi.fn();
    const setDuelPending = vi.fn();
    const captureUndo = vi.fn();
    registerRuntime({ setVarTree: gameActions.setVarTreeState, addLog });
    const handlers = {};
    function Harness() {
      Object.assign(handlers, useDuel({
        act, addLog, duelPending: null,
        setActiveTarget: vi.fn(), setDuelPending, setDuelingNpc: vi.fn(),
        duelingNpc: null, pendingQuestBranch: null, noteAction: vi.fn(), jotNote: vi.fn(),
        aiSummarizeFact: vi.fn(), setPendingQuestBranch: vi.fn(), captureUndo,
        turnGenerationRef: { current: 0 }, narrator: { canAsk: () => false },
      }));
      return null;
    }
    renderToStaticMarkup(createElement(Harness));
    return { npc, handlers, act, addLog, setDuelPending, captureUndo, restoreStore };
  }

  it("looks at an un-looked NPC instead of opening the duel, then duels on the next click", async () => {
    const { npc, handlers, act, setDuelPending, restoreStore } = setupGate();
    try {
      await handlers.handleNpcDuel(npc);
      expect(act).toHaveBeenCalledWith("看 才旦", expect.any(Array), expect.objectContaining({ inspect: true }));
      expect(setDuelPending).not.toHaveBeenCalled();
      expect(gameStore.getState().varTree.世界.端详过人物).toContain("才旦");
      await handlers.handleNpcDuel(npc);
      expect(setDuelPending).toHaveBeenCalledWith(npc);
    } finally {
      restoreStore();
    }
  });

  it("V3 队列接续路径（skipCaptureUndo）未端详不跑说书回合、直拉切磋确认、时辰不双跳", async () => {
    const { npc, handlers, act, setDuelPending, restoreStore } = setupGate();
    try {
      const timeBefore = gameStore.getState().time;
      await handlers.handleNpcDuel(npc, { skipCaptureUndo: true });
      // 不触发二次 act("look ...") 整轮说书
      expect(act).not.toHaveBeenCalled();
      // 端详纯状态落账照记
      expect(gameStore.getState().varTree.世界.端详过人物).toContain("才旦");
      // 直接拉起切磋确认，不中断不等二次点击
      expect(setDuelPending).toHaveBeenCalledWith(npc);
      // 时辰不双跳（lookNpc 特征本身不加时辰，确认无 +1/+2）
      expect(gameStore.getState().time).toBe(timeBefore);
    } finally {
      restoreStore();
    }
  });

  it("夜班急修：打字路径 autoProceedAfterLook 未端详直拉邀战且照常捕获撤销点", async () => {
    const { npc, handlers, act, setDuelPending, restoreStore } = setupGate();
    try {
      await handlers.handleNpcDuel(npc, { autoProceedAfterLook: true });
      // 不跑 act("look ...") 整轮说书（决斗队列空转复发根因：老路 return 后邀战永不落地）
      expect(act).not.toHaveBeenCalled();
      expect(gameStore.getState().varTree.世界.端详过人物).toContain("才旦");
      // 邀战当回合落地——入队后必出切磋确认
      expect(setDuelPending).toHaveBeenCalledWith(npc);
    } finally {
      restoreStore();
    }
  });

  it("V3 按钮老路（无 skipCaptureUndo）保留二次确认习惯不变", async () => {
    const { npc, handlers, act, setDuelPending, restoreStore } = setupGate();
    try {
      await handlers.handleNpcDuel(npc);
      expect(act).toHaveBeenCalledWith("看 才旦", expect.any(Array), expect.objectContaining({ inspect: true }));
      expect(setDuelPending).not.toHaveBeenCalled();
    } finally {
      restoreStore();
    }
  });
});

describe("气头上邀战文案", () => {
  it("pissed 时挑衅开打方向（不写心平气和点头应下），非 pissed 原文案不变", () => {
    const npc = { name: "师父" };
    expect(duelInviteLine(npc, { angry: true })).toContain("打将过来");
    expect(duelInviteLine(npc, { angry: true })).not.toContain("点头应下");
    expect(duelInviteLine(npc)).toContain("点头应下");
  });

  it("openDuelAfterNarration 按怒气状态分流文案", async () => {
    const lines = [];
    const addLog = (entries) => lines.push(...entries.map((e) => e.text));
    initGameStore({ flags: [], inv: [], questProgress: {}, room: { name: "曲措乡", npcs: [] }, char: { name: "行旅" },
      varTree: { 角色: { 师父: { 生气状态: { active: true, turnsLeft: 2, reason: "偷窃被察觉" } } }, 世界: {} } });
    await openDuelAfterNarration({ addLog, setDuelPending: vi.fn(), isStale: () => false }, { name: "师父" });
    expect(lines[0]).toContain("打将过来");
  });
});

// B02 自己人不切磋（Review「先改再合」）：打字路径绕过菜单置灰，汇入口
// handleNpcDuel 用 ownTeamSparBlock 同一把尺再拦——只出提示，不落账、不开打。
describe("B02 打字路径拒打自己人", () => {
  function setupBlock(storeOverrides, npcInit) {
    const npc = npcInit;
    const restoreStore = freshStore({
      room: { name: "鱼定村", npcs: [npc], items: [] },
      char: { name: "测试主角", hp: [10, 10] },
      varTree: { 角色: {}, 世界: {} },
      pot: 0, inv: [], skills: [], flags: [], questProgress: {}, time: 1, log: [],
      ...storeOverrides,
    });
    const addLog = vi.fn();
    const act = vi.fn();
    const setDuelPending = vi.fn();
    const captureUndo = vi.fn();
    registerRuntime({ setVarTree: gameActions.setVarTreeState, addLog });
    const handlers = {};
    function Harness() {
      Object.assign(handlers, useDuel({
        act, addLog, duelPending: null,
        setActiveTarget: vi.fn(), setDuelPending, setDuelingNpc: vi.fn(),
        duelingNpc: null, pendingQuestBranch: null, noteAction: vi.fn(), jotNote: vi.fn(),
        aiSummarizeFact: vi.fn(), setPendingQuestBranch: vi.fn(), captureUndo,
        turnGenerationRef: { current: 0 }, narrator: { canAsk: () => false },
      }));
      return null;
    }
    renderToStaticMarkup(createElement(Harness));
    return { npc, handlers, act, addLog, setDuelPending, captureUndo, restoreStore };
  }

  const expectRefused = async ({ npc, handlers, act, addLog, setDuelPending, captureUndo }) => {
    await handlers.handleNpcDuel(npc);
    expect(setDuelPending).not.toHaveBeenCalled();
    expect(act).not.toHaveBeenCalled();
    expect(captureUndo).not.toHaveBeenCalled();
    const texts = addLog.mock.calls.flatMap(([entries]) => entries || []).map((e) => e.text);
    expect(texts.some((t) => t.includes("免了"))).toBe(true);
    expect(texts.some((t) => t.includes(npc.name))).toBe(false);
    // 拒打不落账：连「端详」这一步都不能记。
    expect(gameStore.getState().varTree?.世界?.端详过人物 || []).not.toContain(npc.name);
  };

  it("队伍同伴（companion 标志）被拒", async () => {
    const env = setupBlock({}, { name: "白栖雪", id: "bqx", levelCap: 4, companion: true });
    try { await expectRefused(env); } finally { env.restoreStore(); }
  });

  it("随从（servantOf）被拒", async () => {
    const env = setupBlock({}, { name: "随从阿四", id: "sc4", levelCap: 2, servantOf: "元朵朵" });
    try { await expectRefused(env); } finally { env.restoreStore(); }
  });

  it("room.npcs 原始对象无标志时按名回查已解锁名册（珍珠）", async () => {
    const env = setupBlock(
      { companionState: { pearl: { unlocked: true, data: { name: "珍珠" } } } },
      { name: "珍珠", id: "pearl_room", levelCap: 3 });
    try { await expectRefused(env); } finally { env.restoreStore(); }
  });

  it("名册未解锁的同名普通人不受影响（对照）", async () => {
    const env = setupBlock({}, { name: "才旦", id: "caidan", levelCap: 1 });
    try {
      await env.handlers.handleNpcDuel(env.npc, { skipCaptureUndo: true });
      expect(env.setDuelPending).toHaveBeenCalledWith(env.npc);
    } finally { env.restoreStore(); }
  });
});
