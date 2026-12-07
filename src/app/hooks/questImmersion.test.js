// 任务抉择去重去出戏 + 战斗抉择开战前过场
import { describe, expect, it, vi, beforeEach } from "vitest";

const apiState = { has: true };
vi.mock("../../engine/ports/storyteller.js", () => ({ hasApiKey: () => apiState.has, askStoryteller: async () => null }));

const { stripMechanicTags, choiceDisplayLabel } = await import("../../domain/rules/quests/immersionText.js");
const { nextStageHintLine } = await import("../../domain/rules/quests/stageBrief.js");
const { QUCUO_QUESTS } = await import("../../domain/data/quests/qucuoQuests.js");
const { resolveQuestChoice, narratePreBattle, preBattlePrompt, PRE_BATTLE_RULES } = await import("./useQuestPanel.js");
const { gameStore, markGameReplaced } = await import("../../store/gameStore.js");
const { withTurnContext } = await import("../../infra/turnMonitor.js");
const { createScheduler } = await import("../../engine/commands/commandScheduler.js");

describe("去出戏标签", () => {
  it("剔除系统机制括号，保留真正的游戏内条件", () => {
    expect(stripMechanicTags("出手帮苏唐（2v2 并肩退敌）")).toBe("出手帮苏唐");
    expect(stripMechanicTags("袖手旁观（关闭支线）")).toBe("袖手旁观");
    expect(stripMechanicTags("出手帮苏唐（2v2）")).toBe("出手帮苏唐");
    expect(stripMechanicTags("先走一步（不触发后续）")).toBe("先走一步");
    expect(stripMechanicTags("买下这匹马（需银80两）")).toBe("买下这匹马（需银80两）");
    expect(choiceDisplayLabel({ label: "（关闭支线）" })).toBe("（关闭支线）"); // 清空了就回落原标签，按钮不至于没字
  });

  it("下一步指引只出一行抉择，选项只列一遍且不带出戏括号（溪边借灶）", () => {
    const quest = QUCUO_QUESTS.find((q) => q.title === "溪边借灶");
    // #936 起溪边借灶是 5 段新流转：村口对峙那一段（s2_standoff）带三路抉择
    const i = quest.stages.findIndex((st) => st.id === "s2_standoff");
    expect(i).toBeGreaterThan(-1);
    const line = nextStageHintLine(quest, { status: "active", currentStageIndex: i }).text;
    expect(line).toBe("  ↳ 下一步，在鱼定村·村口抉择：「出手帮苏唐」、「袖手旁观」、「帮恶丐说话」");
    expect(line).not.toMatch(/可选|关闭支线|2v2/);
    expect(line.split("\n")).toHaveLength(1);
  });
});

describe("战斗抉择的开战前过场（纯叙事调用，不走结算回合）", () => {
  const quest = { id: "q_test", title: "试炼", giver: "苏唐", stages: [{ description: "恶丐拦住了苏唐。", choices: [] }] };
  const choice = { label: "出手帮苏唐（2v2 并肩退敌）", flag: "q_test_fight", resolve: "combat", combatNpc: { name: "恶丐" }, aftermath: "收尾" };
  const deps = (over = {}) => ({
    act: vi.fn(), apiCfg: { questTriggerMode: "ai" }, addLog: vi.fn(), setPendingQuestBranch: vi.fn(), setDuelingNpc: vi.fn(),
    setActivePersuasion: vi.fn(), captureUndo: vi.fn(), forceAdvanceQuest: vi.fn(), canAsk: () => true, ...over,
  });
  const run = (d) => resolveQuestChoice(d, { quest, stage: quest.stages[0] }, choice);
  beforeEach(() => { apiState.has = true; gameStore.setState({ flags: [], questProgress: {}, time: 240 }); });

  it("(a) 实际发给 AI 的消息含过场指令与「写到一触即发即止、不写交手与胜负」约束；choice.preBattle 优先", async () => {
    const ask = vi.fn(async () => "你一步跨出，喝道「我来助你」，苏唐又惊又喜，恶丐怒吼着扑来。");
    await run(deps({ ask }));
    const [sys, user] = ask.mock.calls[0];
    expect(sys).toContain(PRE_BATTLE_RULES);
    expect(user).toContain("我来助你");
    expect(user).toContain("苏唐又惊又喜");
    expect(user).toContain("恶丐恼羞成怒");
    expect(user).toContain("不写任何招式交锋、伤势与胜负结果");
    expect(user).not.toContain("关闭支线");
    const custom = vi.fn(async () => "定制过场正文");
    await resolveQuestChoice(deps({ ask: custom }), { quest, stage: quest.stages[0] }, { ...choice, preBattle: "苏唐把竹刀抛给你" });
    expect(custom.mock.calls[0][1]).toContain("过场要写：苏唐把竹刀抛给你");
  });

  it("(b) 成功：过场先落日志再开打；不调 act（不过判官、不走 commitRound）、时钟不动、旗标不动", async () => {
    const order = [];
    const ask = vi.fn(async () => { order.push("ask"); return "过场正文。"; });
    const d = deps({ ask });
    d.setDuelingNpc.mockImplementation(() => order.push("duel"));
    await run(d);
    expect(order).toEqual(["ask", "duel"]);
    expect(d.act).not.toHaveBeenCalled();
    expect(gameStore.getState().time).toBe(240);
    expect(gameStore.getState().flags).not.toContain("q_test_fight");
    expect(d.forceAdvanceQuest).not.toHaveBeenCalled();
    expect(d.addLog.mock.calls.map((c) => c[0][0].text)).toEqual(["> ❢ 试炼：出手帮苏唐", "  过场正文。"]);
    expect(d.setPendingQuestBranch).toHaveBeenCalledWith(expect.objectContaining({ questId: "q_test", mode: "combat" }));
  });

  it("(b) 兜底：没配 AI 或请求失败只落一行简短过场照常开打，同样不调 act、不动时钟", async () => {
    for (const d of [deps({ canAsk: () => false, ask: vi.fn() }), deps({ ask: vi.fn(async () => null) }), deps({ ask: vi.fn(async () => { throw new Error("down"); }) })]) {
      await run(d);
      expect(d.act).not.toHaveBeenCalled();
      expect(d.addLog.mock.calls.at(-1)[0][0].text).toContain("一触即发");
      expect(d.setDuelingNpc).toHaveBeenCalled();
      expect(gameStore.getState().time).toBe(240);
    }
  });

  it("(c) 请求期间点了停止（调度器给本任务轨迹打 cancelled）：不写兜底、不挂分支、不开打", async () => {
    const trace = { id: "t1" };
    let release;
    const ask = vi.fn(() => new Promise((r) => { release = r; }));
    const d = deps({ ask });
    const pending = withTurnContext(trace, () => run(d));
    trace.cancelled = true; // 等同 scheduler.stopRunning 对本任务轨迹的标记
    release(null);
    await pending;
    expect(d.addLog.mock.calls.map((c) => c[0][0].text)).toEqual(["> ❢ 试炼：出手帮苏唐"]);
    expect(d.setPendingQuestBranch).not.toHaveBeenCalled();
    expect(d.setDuelingNpc).not.toHaveBeenCalled();
  });

  it("(c) 请求期间切了存档（game epoch 变）：同样安静返回", async () => {
    let release;
    const ask = vi.fn(() => new Promise((r) => { release = r; }));
    const d = deps({ ask });
    const pending = run(d);
    markGameReplaced(); // 读档/开新局会换 game epoch
    release("过场正文。");
    await pending;
    expect(d.setDuelingNpc).not.toHaveBeenCalled();
    expect(d.addLog.mock.calls.some((c) => c[0][0].text.includes("一触即发") || c[0][0].text.includes("过场正文"))).toBe(false);
  });

  it("调度器停止时真的给被停任务的轨迹打上 cancelled", async () => {
    const scheduler = createScheduler();
    let seen = null;
    let release;
    const p = scheduler.dispatch("questChoice", (entry) => { seen = entry.trace; return new Promise((r) => { release = r; }); });
    await Promise.resolve();
    expect(scheduler.stopRunning()).toBe(true);
    expect(seen?.cancelled).toBe(true);
    release();
    await p;
  });

  it("narratePreBattle 的返回值区分三种结局", async () => {
    const log = vi.fn();
    expect(await narratePreBattle({ addLog: log, canAsk: () => true, ask: async () => "正文" }, quest, quest.stages[0], choice)).toBe("narrated");
    expect(await narratePreBattle({ addLog: log, canAsk: () => false }, quest, quest.stages[0], choice)).toBe("fallback");
    expect(await narratePreBattle({ addLog: log, canAsk: () => true, ask: async () => "正文", isCancelled: () => true }, quest, quest.stages[0], choice)).toBe("cancelled");
    expect(preBattlePrompt(quest, quest.stages[0], { ...choice, preBattle: "定制" })).toBe("定制");
  });
});
