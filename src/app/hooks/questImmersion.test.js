// 任务抉择去重去出戏 + 战斗抉择开战前过场
import { describe, expect, it, vi, beforeEach } from "vitest";

const apiState = { has: true };
vi.mock("../../engine/ports/storyteller.js", () => ({ hasApiKey: () => apiState.has }));

const { stripMechanicTags, choiceDisplayLabel } = await import("../../domain/rules/quests/immersionText.js");
const { nextStageHintLine } = await import("../../domain/rules/quests/stageBrief.js");
const { QUCUO_QUESTS } = await import("../../domain/data/quests/qucuoQuests.js");
const { resolveQuestChoice, narratePreBattle, preBattlePrompt } = await import("./useQuestPanel.js");
const { gameStore } = await import("../../store/gameStore.js");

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
    const i = quest.stages.findIndex((st) => st.choices?.some((c) => /关闭支线|2v2/.test(c.label || "")));
    const line = nextStageHintLine(quest, { status: "active", currentStageIndex: i }).text;
    expect(line).toBe("  ↳ 下一步，在鱼定村·村口抉择：「出手帮苏唐」、「袖手旁观」、「帮恶丐说话」");
    expect(line).not.toMatch(/可选|关闭支线|2v2/);
    expect(line.split("\n")).toHaveLength(1);
  });
});

describe("战斗抉择的开战前过场", () => {
  const quest = { id: "q_test", title: "试炼", giver: "苏唐", stages: [{ description: "恶丐拦住了苏唐。", choices: [] }] };
  const choice = { label: "出手帮苏唐（2v2 并肩退敌）", flag: "q_test_fight", resolve: "combat", combatNpc: { name: "恶丐" }, aftermath: "收尾" };
  const deps = (act) => ({
    act, apiCfg: { questTriggerMode: "ai" }, addLog: vi.fn(), setPendingQuestBranch: vi.fn(), setDuelingNpc: vi.fn(),
    setActivePersuasion: vi.fn(), captureUndo: vi.fn(), forceAdvanceQuest: vi.fn(),
  });
  beforeEach(() => { apiState.has = true; gameStore.setState({ flags: [], questProgress: {} }); });

  it("默认过场提示：亮明立场、盟友又惊又喜、对手扑上、定格一触即发，不写过程与胜负", () => {
    const p = preBattlePrompt(quest, quest.stages[0], choice);
    expect(p).toContain("我来助你");
    expect(p).toContain("苏唐又惊又喜");
    expect(p).toContain("恶丐恼羞成怒");
    expect(p).toContain("不写任何招式交锋与胜负结果");
    expect(p).not.toContain("关闭支线");
    expect(preBattlePrompt(quest, quest.stages[0], { ...choice, preBattle: "定制过场" })).toBe("定制过场");
  });

  it("有 AI：先走结算轮叙事（不过判官）写过场，写完才拉起切磋；任务旗标不动", async () => {
    const order = [];
    const act = vi.fn(async () => { order.push("act"); return { ok: true, narrated: true }; });
    const d = deps(act);
    d.setDuelingNpc.mockImplementation(() => order.push("duel"));
    await resolveQuestChoice(d, { quest, stage: quest.stages[0] }, choice);
    expect(order).toEqual(["act", "duel"]);
    expect(act.mock.calls[0][2]).toMatchObject({ settle: true, keepUndo: true, silentCmd: true });
    expect(d.setPendingQuestBranch).toHaveBeenCalledWith(expect.objectContaining({ questId: "q_test", flag: "q_test_fight", mode: "combat" }));
    expect(d.forceAdvanceQuest).not.toHaveBeenCalled();
    expect(gameStore.getState().flags).not.toContain("q_test_fight");
    expect(d.addLog.mock.calls[0][0][0].text).toBe("> ❢ 试炼：出手帮苏唐");
  });

  it("没配 AI 或叙事失败：落一行简短过场照常开打，不卡住", async () => {
    apiState.has = false;
    const act = vi.fn();
    let d = deps(act);
    await narratePreBattle(d, quest, quest.stages[0], choice);
    expect(act).not.toHaveBeenCalled();
    expect(d.addLog.mock.calls.at(-1)[0][0].text).toContain("一触即发");
    apiState.has = true;
    d = deps(vi.fn(async () => { throw new Error("down"); }));
    await resolveQuestChoice(d, { quest, stage: quest.stages[0] }, choice);
    expect(d.addLog.mock.calls.some((c) => c[0][0].text.includes("一触即发"))).toBe(true);
    expect(d.setDuelingNpc).toHaveBeenCalled();
  });
});
