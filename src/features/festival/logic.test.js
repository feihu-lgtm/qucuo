import { seededRand } from "../../utils/seededRandom.js";
import { describe, expect, it } from "vitest";
import { settleEnterContest, settleInviteCompanion, settleNightTogether, probeInviteCompanion, resolveFestivalNpc, placeBet, pendingMidnightEvent, resolveMidnightYield } from "./logic.js";
import { contestFlag, companionFlag, nightDoneFlag, MIDNIGHT_FLAG, FESTIVAL_CONTESTS } from "../../domain/data/festival/festivalData.js";
import { QUCUO_QUESTS } from "../../domain/data/quests/qucuoQuests.js";

const day = 29; // time 落在第 30 天=正日（U6 月度周期：非正日一律不开闸，见 paomaSchedule）
const baseState = (over = {}) => ({
  time: day * 24 + 8, // 上午 8 时，跑马开场中
  char: { name: "主角", special: { 身法: 9, 体魄: 9, 气运: 9, 智谋: 9 }, money: 100 },
  inv: [], flags: [], varTree: {}, questProgress: {}, skills: [],
  room: { name: "后山平台", npcs: [] }, innerRoomName: "跑马场",
  ...over,
});
const applyChange = (state, key, change) =>
  typeof change === "function" ? change(state[key] ?? undefined) : change;

// 前置：跨届 horseFed 不认（Review #1）——插在参赛块前
describe("跑马大会·参赛", () => {
  it("时辰不对不开场", () => {
    const r = settleEnterContest(baseState({ time: day * 24 + 14 }), "saima");
    expect(Object.keys(r.changes)).toHaveLength(0);
    expect(r.logs[0].text).toContain("未开场");
  });

  it("参赛记分 + 每日一次 flag", () => {
    const state = baseState();
    const r = settleEnterContest(state, "saima");
    const flags = applyChange(state, "flags", r.changes.flags);
    expect(flags).toContain(contestFlag("saima", "enter", day));
    // U9 Review #5：参赛耗一时辰——time+1 显式写进 changes（同游/夜话同口径），测试锁住。
    expect(r.changes.time).toBe(state.time + 1);
    expect(Object.keys(settleEnterContest({ ...state, flags }, "saima").changes)).toHaveLength(0);
  });

  it("高分夺魁：paoma_saima 完成、夺魁旗落下", () => {
    const state = baseState(); // 90 起评 + 浮动，稳超梅朵 78
    const r = settleEnterContest(state, "saima");
    // P1-2：预制成品 winSettle/loseSettle 句已废（统一律只许预制提示词）——
    // settle 字段不再返回，胜负事实全走 facts 提示词交 AI 写。
    expect(r.settle).toBeUndefined();
    expect(r.facts).toContain("跑马");
    const flags = applyChange(state, "flags", r.changes.flags);
    expect(flags).toContain("paoma_saima_win");
    const qp = applyChange(state, "questProgress", r.changes.questProgress);
    expect(qp.paoma_saima.status).toBe("completed");
  });
});

describe("跑马大会·下注", () => {
  it("当场开奖、扣钱、记 flag；没钱不能押", () => {
    const state = baseState();
    const r = placeBet(state, "saima", "梅朵", 30);
    expect(r.changes.char.money).not.toBe(100);
    const flags = applyChange(state, "flags", r.changes.flags);
    expect(flags).toContain(contestFlag("saima", "bet", day));
    expect(placeBet(baseState({ char: { ...state.char, money: 5 } }), "saima", "梅朵", 30).changes).toBeUndefined();
    expect(placeBet(state, "saima", "梅朵", 60).changes).toBeUndefined();
    expect(placeBet({ ...state, flags }, "saima", "丹增", 10).changes).toBeUndefined();
  });
});

describe("跑马大会·同游与夜话", () => {
  const withFavor = (favor) => baseState({ varTree: { 角色: { 梅朵: { 好感度: favor } } } });

  it("好感 60 才邀得动，一天一人", () => {
    expect(Object.keys(settleInviteCompanion(withFavor(50), "梅朵").changes)).toHaveLength(0);
    const state = withFavor(70);
    const r = settleInviteCompanion(state, "梅朵");
    const flags = applyChange(state, "flags", r.changes.flags);
    expect(flags).toContain(companionFlag("梅朵", day));
    const varTree = applyChange(state, "varTree", r.changes.varTree);
    expect(varTree.角色.梅朵.好感度).toBe(75);
    // 同日不可再邀别人
    expect(Object.keys(settleInviteCompanion({ ...state, flags, varTree }, "才旦").changes)).toHaveLength(0);
  });

  it("夜话：须同游过 + 戌亥时 + 固定文本 + 好感+10", () => {
    const state = withFavor(70);
    const invited = settleInviteCompanion(state, "梅朵");
    const flags = applyChange(state, "flags", invited.changes.flags);
    const night = { ...state, flags, time: day * 24 + 20 };
    // #752 U9：手写成品句废除——logs 只有系统好感行，正文走 festival.beat AI 现写，
    // 「面具」主题只作 facts 提示词（不直接进玩家正文）。
    const r = settleNightTogether(night, "梅朵");
    expect(r.logs[0].t).toBe("affection");
    expect(r.facts).toContain("面具");
    expect(r.facts).not.toContain("马厩边的帐帘");
    const varTree = applyChange(night, "varTree", r.changes.varTree);
    expect(varTree.角色.梅朵.好感度).toBe(80);
    const flags2 = applyChange(night, "flags", r.changes.flags);
    expect(flags2).toContain(nightDoneFlag("梅朵", day));
    // 没同游不能夜话
    expect(Object.keys(settleNightTogether(baseState({ time: day * 24 + 20 }), "梅朵").changes)).toHaveLength(0);
    // 白日不能夜话
    expect(Object.keys(settleNightTogether(baseState({ flags }), "梅朵").changes)).toHaveLength(0);
  });
});

describe("跑马大会·子夜之变", () => {
  it("只在正日子时触发；首届推任务、当届防重、避让权威 −15（U11）", () => {
    expect(pendingMidnightEvent(baseState())).toBeNull();
    const night = baseState({ time: day * 24 + 23 });
    const ev = pendingMidnightEvent(night);
    expect(ev).toBeTruthy();
    expect(ev.choices.some((c) => c.kind === "combat")).toBe(true);
    // 当届已了（midnight[monthIndex] 有记）不再触发——C-14 防重
    const done = { ...night, paomaFestival: { authorityScore: 60, midnight: { 1: { eventId: "zei", outcome: "yielded" } }, contests: {}, lastMonthIndex: null } };
    expect(pendingMidnightEvent(done)).toBeNull();

    const r = resolveMidnightYield(night, "zei");
    // 首届：任务旗照推
    const flags = applyChange(night, "flags", r.changes.flags);
    expect(flags).toContain(MIDNIGHT_FLAG);
    expect(flags).toContain("paoma_ziye_yield");
    const qp = applyChange(night, "questProgress", r.changes.questProgress);
    expect(qp.paoma_ziye.status).toBe("completed");
    // 权威 −15 落 paomaFestival（系统状态不是 varTree）+当届防重标记
    expect(r.changes.paomaFestival.authorityScore).toBe(45);
    expect(r.changes.paomaFestival.midnight[1]).toEqual({ eventId: "zei", outcome: "yielded" });
    // 威望 -8 落 varTree（首届任务账依旧）
    const varTree = applyChange(night, "varTree", r.changes.varTree);
    expect(varTree.世界.威望).toBe(-8);
  });

  it("次届避让：不推任务只走权威账（U11 设计稿 3.6）", () => {
    const night = baseState({
      time: day * 24 + 23,
      flags: [MIDNIGHT_FLAG, "paoma_ziye_yield"],
      questProgress: { paoma_ziye: { status: "completed" } },
    });
    const r = resolveMidnightYield(night, "guan");
    expect(r.changes.flags).toBeUndefined(); // 不再写任务旗
    expect(r.changes.paomaFestival.authorityScore).toBe(45);
    expect(r.changes.paomaFestival.midnight[1].outcome).toBe("yielded");
  });

  it("faction 加权：黑风寨声望为负 zei 权重 40（C-14）", async () => {
    const { pickMidnightEvent } = await import("../../domain/rules/festival/rules.js");
    const neg = { 世界: { 势力声誉: { 黑风寨: -20 } } };
    const pos = {};
    // rng 0.5 落点：负声望时 zei 区间变宽——多抽几次统计 zei 命中率明显上升
    const count = (vt) => {
      let zei = 0;
      for (let i = 0; i < 200; i++) {
        const ev = pickMidnightEvent({ varTree: vt, flags: [], rng: seededRand(i, "t") });
        if (ev.id === "zei") zei++;
      }
      return zei;
    };
    expect(count(neg)).toBeGreaterThan(count(pos));
  });

  it("Review#1：同届两次胜负只记一次（midnightOutcomeChange 防重返 null）", async () => {
    const { midnightOutcomeChange } = await import("./logic.js");
    const state = { time: day * 24 + 23, flags: [] };
    const first = midnightOutcomeChange(state, "zei", "defended");
    expect(first.paomaFestival.authorityScore).toBe(80);
    expect(first.paomaFestival.midnight[1]).toEqual({ eventId: "zei", outcome: "defended" });
    // 同届再触发（输了再打/重复结算）——null，不落账
    const again = midnightOutcomeChange({ ...state, paomaFestival: first.paomaFestival }, "zei", "lost");
    expect(again).toBeNull();
  });

  it("Review#2：prep +10 三结果同口径——护胜 60+20+10，再触发不重复", async () => {
    const { midnightOutcomeChange } = await import("./logic.js");
    const state = { time: day * 24 + 23, flags: ["paoma_prep_meiduo_done"] };
    const win = midnightOutcomeChange(state, "guan", "defended");
    expect(win.paomaFestival.authorityScore).toBe(90); // 60+20+10
    expect(win.paomaFestival.prepMeiduoAuthorityCredited).toBe(true);
    // 避让同口径：次届（新一届 monthIndex=2）避让 = 90-15 不再加 10
    const next = { time: (day + 30) * 24 + 23, flags: ["paoma_prep_meiduo_done"], paomaFestival: win.paomaFestival };
    const yieldOut = midnightOutcomeChange(next, "zei", "yielded");
    expect(yieldOut.paomaFestival.authorityScore).toBe(75); // 90-15，无重复 +10
  });

  it("Review#3：次届拔刀胜 +20 落账（不依赖任务态）", async () => {
    const { midnightOutcomeChange } = await import("./logic.js");
    // 次届：任务已 completed、MIDNIGHT_FLAG 在——权威照落
    const state = {
      time: (day + 30) * 24 + 23,
      flags: [MIDNIGHT_FLAG, "paoma_ziye_zei"],
      questProgress: { paoma_ziye: { status: "completed" } },
    };
    const out = midnightOutcomeChange(state, "zei", "defended");
    expect(out).not.toBeNull();
    expect(out.paomaFestival.authorityScore).toBe(80); // 60+20
    expect(out.paomaFestival.midnight[2].outcome).toBe("defended");
  });

  it("梅朵筹备权威 +10 只补记一次（U7 留下账）：三种结果同口径，已补记/无旗不补", async () => {
    const { midnightOutcomeChange } = await import("./logic.js");
    const state = { time: day * 24 + 23, flags: ["paoma_prep_meiduo_done"] };
    for (const [outcome, score] of [["defended", 90], ["paid", 75], ["yielded", 55], ["lost", 45]]) {
      const out = midnightOutcomeChange(state, "guan", outcome);
      expect(out.paomaFestival.authorityScore, outcome).toBe(score);
      expect(out.delta, outcome).toBe(score - 60);
      expect(out.paomaFestival.prepMeiduoAuthorityCredited, outcome).toBe(true);
    }
    // 已补记不再加：次届护胜只 +20
    const credited = midnightOutcomeChange(state, "guan", "lost").paomaFestival;
    const next = midnightOutcomeChange({ ...state, time: (day + 30) * 24 + 23, paomaFestival: credited }, "zei", "defended");
    expect(next.paomaFestival.authorityScore).toBe(65);
    // 没旗不补
    const bare = midnightOutcomeChange({ ...state, flags: [] }, "guan", "defended");
    expect(bare.paomaFestival.authorityScore).toBe(80);
    expect(bare.paomaFestival.prepMeiduoAuthorityCredited).toBeUndefined();
  });
});


describe("horseFed 届次锁定（Review #1）", () => {
  it("上一届喂过、本届没喂 → 不加成", async () => {
    const { judgeContest } = await import("./logic.js");
    const base = { ...baseState(), char: { name: "主角", special: { 身法: 5, 体魄: 5, 气运: 5, 智谋: 5 } } };
    // 往届旗 monthIndex=0；当前第 30 天 monthIndex=1（30 天一届）
    const stale = { ...base, flags: ["paoma_horse_fed_0"] };
    const a = judgeContest(stale, "saima", { tactics: ["steady", "steady", "steady"] });
    const b = judgeContest({ ...base, flags: [] }, "saima", { tactics: ["steady", "steady", "steady"] });
    expect(a.score).toBe(b.score); // 往届旗零加成
    const fed = judgeContest({ ...base, flags: ["paoma_horse_fed_1"] }, "saima", { tactics: ["steady", "steady", "steady"] });
    expect(fed.score).toBe(b.score + 6); // 本届旗 +6
  });
});
