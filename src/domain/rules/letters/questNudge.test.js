// MAIL-3 催办信：四类阈值、停滞账（首见 / 推进即重置）、写信人（段 giver 优先、亡故不寄、随从在队不寄）、
// 相邻线索、后果（限时误期 -10 记怨 / 支线第 28 日关闭 -5 / 随从第二封起冷落）、角标。
import { describe, expect, it } from "vitest";
import {
  NUDGE_DAYS, NUDGE_FAVOR, SIDE_CLOSE_DAY, TIMED_LEFT_DAYS,
  questLineOf, questNudgeBadges, questNudgeReasons, settleQuestNudges,
} from "./questNudge.js";
import { QUCUO_QUESTS } from "../../data/quests/qucuoQuests.js";
import { CORE_COMPANION_QUESTS } from "../../data/quests/coreCompanionQuests.js";
import { collectLetterReasons } from "./reasons.js";

const DAY = 24;
// 章节主线多无发布人字段：写信人退同行同伴
const MAIN = QUCUO_QUESTS.find((q) => q.chapter && q.stages?.[0]?.playerHint);
const PARTY = { xmz: { unlocked: true, active: true, label: "夏明珠", data: { name: "夏明珠" } } };
const SIDE = QUCUO_QUESTS.find((q) => !q.chapter && q.giver && q.stages?.length >= 2);
const COMP = CORE_COMPANION_QUESTS[0];
const prog = (stage = 0, extra = {}) => ({ status: "active", currentStageIndex: stage, ...extra });
const at = ({ qp, ledger = {}, days = 0, world = {}, companionState = {}, chars = {} }) => ({
  time: days * DAY, questProgress: qp, companionState,
  varTree: { 世界: { 催办: ledger, ...world }, 角色: chars },
});
const writer = (q, stage = 0) => q.stages[stage].giver || q.giver;

describe("分类与阈值", () => {
  it("章节任务算主线、随从支线、带期限算限时、其余无时限支线", () => {
    expect(questLineOf(MAIN.id, MAIN, prog())).toBe("main");
    expect(questLineOf(SIDE.id, SIDE, prog())).toBe("side");
    expect(questLineOf(COMP.id, null, prog())).toBe("companion");
    expect(questLineOf(SIDE.id, SIDE, prog(0, { timeLimitDays: 5 }))).toBe("timed");
    expect([NUDGE_DAYS.main, NUDGE_DAYS.side, NUDGE_DAYS.companion, TIMED_LEFT_DAYS]).toEqual([[5, 10], [7, 14, 21], [10, 20], [3, 1, 0]]);
  });
  it("主线停滞 5 日第一封、10 日第二封附相邻线索；4 日不寄；不发第三封", () => {
    const ledger = { [MAIN.id]: { stage: 0, since: 0 } };
    expect(questNudgeReasons(at({ qp: { [MAIN.id]: prog() }, ledger, days: 4, companionState: PARTY }))).toEqual([]);
    expect(questNudgeReasons(at({ qp: { [MAIN.id]: prog() }, ledger, days: 5 }))).toEqual([]); // 无发布人也无同伴：不寄
    const [first] = questNudgeReasons(at({ qp: { [MAIN.id]: prog() }, ledger, days: 5, companionState: PARTY }));
    expect(first).toMatchObject({ npcName: MAIN.stages[0].giver || MAIN.giver || "夏明珠", reason: "main_nudge", reasonKey: `nudge:${MAIN.id}:0:1`, meta: { questId: MAIN.id, stage: 0, level: 1, line: "main" } });
    expect(first.facts.summary).not.toContain("另有一条线索");
    const [second] = questNudgeReasons(at({ qp: { [MAIN.id]: prog() }, ledger, days: 30, companionState: PARTY }));
    expect(second.meta.level).toBe(2);
    expect(second.facts.summary).toContain(`另有一条线索：${MAIN.stages[0].playerHint}`);
  });
  it("无时限支线 7 / 14 / 21 日；随从支线 10 / 20 日且随从在队不寄", () => {
    const ledger = { [SIDE.id]: { stage: 0, since: 0 }, [COMP.id]: { stage: 0, since: 0 } };
    const qp = { [SIDE.id]: prog(), [COMP.id]: prog() };
    expect(questNudgeReasons(at({ qp, ledger, days: 21 })).map((c) => [c.meta.questId, c.meta.level])).toEqual([[SIDE.id, 3], [COMP.id, 2]]);
    const inParty = { xx: { unlocked: true, active: true, label: COMP.companionName, data: { name: COMP.companionName } } };
    expect(questNudgeReasons(at({ qp, ledger, days: 21, companionState: inParty })).map((c) => c.meta.questId)).toEqual([SIDE.id]);
  });
  it("限时支线：剩 3 日、1 日、到期当日各一封", () => {
    const qp = { [SIDE.id]: prog(0, { timeLimitDays: 5 }) };
    const ledger = { [SIDE.id]: { stage: 0, since: 0 } };
    expect(questNudgeReasons(at({ qp, ledger, days: 1 }))).toEqual([]);
    expect(questNudgeReasons(at({ qp, ledger, days: 2 }))[0].meta.level).toBe(1);
    expect(questNudgeReasons(at({ qp, ledger, days: 4 }))[0].meta.level).toBe(2);
    const last = questNudgeReasons(at({ qp, ledger, days: 5 }))[0];
    expect(last.meta.level).toBe(3);
    expect(last.facts.summary).toContain("今日便是期限");
  });
  it("写信人亡故不寄；停滞账段号对不上（已推进）不寄；催办登记进事由来源", () => {
    const ledger = { [SIDE.id]: { stage: 0, since: 0 } };
    const dead = at({ qp: { [SIDE.id]: prog() }, ledger, days: 7, world: { 生死: { [writer(SIDE)]: { status: "dead" } } } });
    expect(questNudgeReasons(dead)).toEqual([]);
    expect(questNudgeReasons(at({ qp: { [SIDE.id]: prog(1) }, ledger, days: 30 }))).toEqual([]);
    expect(collectLetterReasons(at({ qp: { [SIDE.id]: prog() }, ledger, days: 7 })).map((c) => c.reason)).toEqual(["side_nudge"]);
  });
});

describe("停滞账与后果（questNudgeRule）", () => {
  const apply = (s, r) => ({ ...s, varTree: r.changes.varTree(s.varTree), ...(r.changes.questProgress ? { questProgress: r.changes.questProgress(s.questProgress) } : {}) });
  it("首见或推进一段即以当下为起点；不在进行中的从账上撤；账不变时不出 changes", () => {
    const s0 = at({ qp: { [SIDE.id]: prog() }, days: 3, ledger: { gone: { stage: 0, since: 0 } } });
    const s1 = apply(s0, settleQuestNudges(s0));
    expect(s1.varTree.世界.催办).toEqual({ [SIDE.id]: { stage: 0, since: 3 * DAY } });
    expect(settleQuestNudges(s1)).toBeNull();
    const s2 = { ...s1, questProgress: { [SIDE.id]: prog(1) }, time: 9 * DAY };
    expect(apply(s2, settleQuestNudges(s2)).varTree.世界.催办[SIDE.id]).toEqual({ stage: 1, since: 9 * DAY });
  });
  it("无时限支线显式 opt-in（closeOnNeglect）才在停滞满 28 日关闭：委托人另请高明、好感 -5", () => {
    const who = writer(SIDE);
    const s = at({ qp: { [SIDE.id]: prog(0, { closeOnNeglect: true }) }, ledger: { [SIDE.id]: { stage: 0, since: 0 } }, days: SIDE_CLOSE_DAY, chars: { [who]: { 好感度: 30 } } });
    const r = settleQuestNudges(s);
    const s1 = apply(s, r);
    expect(s1.questProgress[SIDE.id]).toMatchObject({ status: "failed", failedReason: "委托人另请高明" });
    expect(s1.varTree.角色[who].好感度).toBe(30 + NUDGE_FAVOR.sideClose);
    expect(r.logs[0].text).toContain("另请高明");
    // 关闭后任务已不在进行中：下一回合从停滞账上撤掉，此后再无变化
    const s2 = apply({ ...s1, time: s1.time + DAY }, settleQuestNudges({ ...s1, time: s1.time + DAY }));
    expect(s2.varTree.世界.催办).toEqual({});
    expect(settleQuestNudges(s2)).toBeNull();
  });
  it("限时误期：任务失败、好感 -10、心账记一笔「怨」", () => {
    const who = writer(SIDE);
    const s = at({ qp: { [SIDE.id]: prog(0, { timeLimitDays: 5 }) }, ledger: { [SIDE.id]: { stage: 0, since: 0 } }, days: 5, chars: { [who]: { 好感度: 50 } } });
    const s1 = apply(s, settleQuestNudges(s));
    expect(s1.questProgress[SIDE.id]).toMatchObject({ status: "failed", failedReason: "期限已过" });
    expect(s1.varTree.角色[who].好感度).toBe(50 + NUDGE_FAVOR.timedFail);
    expect(s1.varTree.角色[who].心账.at(-1)).toMatchObject({ tag: "怨", summary: `托你办的「${SIDE.title}」误了期限` });
  });
  it("随从支线：第二封起冷落，推进一段即恢复（不关闭）", () => {
    const s = at({ qp: { [COMP.id]: prog() }, ledger: { [COMP.id]: { stage: 0, since: 0 } }, days: 20 });
    const s1 = apply(s, settleQuestNudges(s));
    expect(s1.varTree.世界.催办[COMP.id].cold).toBe(true);
    expect(s1.questProgress[COMP.id].status).toBe("active");
    const s2 = { ...s1, questProgress: { [COMP.id]: prog(1) } };
    expect(apply(s2, settleQuestNudges(s2)).varTree.世界.催办[COMP.id].cold).toBeUndefined();
  });
});

describe("任务栏角标", () => {
  it("取当前段最高封次；推进一段即消", () => {
    const inbox = [
      { npcName: "甲", reason: "side_nudge", read: true, facts: { summary: "搁了 7 日" }, meta: { questId: SIDE.id, stage: 0, level: 1 } },
      { npcName: "甲", reason: "side_nudge", read: false, facts: { summary: "搁了 14 日" }, meta: { questId: SIDE.id, stage: 0, level: 2 } },
      { npcName: "乙", reason: "festival" },
    ];
    expect(questNudgeBadges({ 世界: { 来信箱: inbox } }, { [SIDE.id]: prog() })).toEqual({ [SIDE.id]: { level: 2, npcName: "甲", summary: "搁了 14 日", read: false } });
    expect(questNudgeBadges({ 世界: { 来信箱: inbox } }, { [SIDE.id]: prog(1) })).toEqual({});
  });
});

describe("没有 opt-in 的支线只提醒、永不因停滞失败（PR #967 Review）", () => {
  const LU = "village1_lubujianbuping"; // 《路见不平》（无 chapter、无 closeOnNeglect）
  const JIE = "village2_jieshixiajiu"; // 《界石下的旧账》requiresQuestCompleted 路见不平
  it("《路见不平》停滞 60 日：仍在进行中、委托人好感不动、催办照发；《界石下的旧账》前置仍可达", () => {
    const lu = QUCUO_QUESTS.find((q) => q.id === LU);
    const jie = QUCUO_QUESTS.find((q) => q.id === JIE);
    expect(lu.chapter).toBeUndefined();
    expect(lu.closeOnNeglect).toBeUndefined();
    expect([].concat(jie.requiresQuestCompleted)).toContain(LU);
    const s = at({ qp: { [LU]: prog() }, ledger: { [LU]: { stage: 0, since: 0 } }, days: 60, chars: { [lu.giver]: { 好感度: 30 } } });
    const r = settleQuestNudges(s);
    const after = r ? { ...s, ...(r.changes.questProgress ? { questProgress: r.changes.questProgress(s.questProgress) } : {}), varTree: r.changes.varTree(s.varTree) } : s;
    expect(after.questProgress[LU].status).toBe("active");
    expect(after.varTree.角色?.[lu.giver]?.好感度 ?? 30).toBe(30);
    const reminders = questNudgeReasons(s);
    expect(reminders.map((c) => [c.meta.questId, c.meta.level])).toEqual([[LU, 3]]);
  });
});
