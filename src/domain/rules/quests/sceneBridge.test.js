// 每一幕接住上一幕：段间衔接、段内抉择接开场、进门开场的落账与开场提示词。
import { describe, expect, it } from "vitest";
import { QUCUO_QUESTS } from "../../data/quests/qucuoQuests.js";
import { markOpeningPlayed, needsOpening, openingMessages, questChoiceBridge, questSceneBridge } from "./sceneBridge.js";

const quest = QUCUO_QUESTS.find((q) => q.id === "village1_lubujianbuping");
const stage = (id) => quest.stages.find((s) => s.id === id);
const at = (district, inner, extra = {}) => ({ room: { name: district }, innerRoomName: inner, flags: [], varTree: {}, ...extra });

describe("路见不平按新设计落地", () => {
  it("进门撞见伤者 → 问不问 → 管不管 → 熊山口 → 回小屋，抽身两处是暂且放下、只有绝话才收线", () => {
    expect(quest.stages.map((s) => s.id)).toEqual(["s0_enter", "s1_decide", "s2_choice", "s3_report"]);
    expect(stage("s0_enter")).toMatchObject({ autoOnEnter: true, requireLocation: { district: "鱼定村", inner: "猎户小屋" } });
    expect(stage("s0_enter").choices.find((c) => c.flag === "quest_village1_leave").shelve).toBe(true);
    expect(stage("s1_decide").choices.find((c) => c.flag === "quest_village1_decline").shelve).toBe(true);
    expect(stage("s1_decide").endByFlag).toEqual({ quest_village1_cutoff: "failed" });
    expect(stage("s1_decide").choices.find((c) => c.flag === "quest_village1_cutoff").final).toBe(true);
    expect(stage("s2_choice").autoOnEnter).toBe(true);
    expect(stage("s0_enter").opening).toContain("拉宗");
  });

  it("情节要点不含现成台词（「」只留给说服对手的开口句）", () => {
    for (const s of quest.stages) {
      for (const text of [s.description, s.opening, ...(s.choices || []).flatMap((c) => [c.narration, c.preBattle, c.aftermath])]) {
        expect(String(text || "")).not.toMatch(/「[^」]*」/);
      }
    }
  });
});

describe("questSceneBridge", () => {
  it("同一处：接着上一幕写，并带上玩家上一幕的选择", () => {
    const text = questSceneBridge(quest, at("鱼定村", "猎户小屋", { flags: ["quest_village1_ask"] }), stage("s1_decide"));
    expect(text).toContain("【衔接上一幕】");
    expect(text).toContain("问一句出了什么事");
    expect(text).toContain("紧接上一幕");
  });

  it("换了地方：要求交代怎么从上一处过来", () => {
    const text = questSceneBridge(quest, at("大草甸", "熊山口", { flags: ["quest_village1_ask", "quest_village1_s1"] }), stage("s2_choice"));
    expect(text).toContain("这事我管了");
    expect(text).toContain("从鱼定村·猎户小屋来到大草甸·熊山口");
  });

  it("首段且不接前一个任务时不出块", () => {
    expect(questSceneBridge(quest, at("鱼定村", "猎户小屋"), stage("s0_enter"))).toBe("");
  });

  it("段内抉择：开场写过就接开场，不重复描写", () => {
    const played = at("鱼定村", "猎户小屋", { varTree: markOpeningPlayed({}, quest, stage("s0_enter"), 3) });
    expect(questChoiceBridge(quest, played, stage("s0_enter"))).toContain("【衔接本幕开场】");
  });
});

describe("进门开场", () => {
  it("没写过才需要开场；写过落在 世界.任务开场", () => {
    const s0 = stage("s0_enter");
    expect(needsOpening({ varTree: {} }, quest, s0)).toBe(true);
    const tree = markOpeningPlayed({ 世界: { 威望: 2 } }, quest, s0, 5);
    expect(tree.世界.威望).toBe(2);
    expect(needsOpening({ varTree: tree }, quest, s0)).toBe(false);
    expect(needsOpening({ varTree: {} }, quest, stage("s1_decide"))).toBe(false);
  });

  it("熊山口开场的提示词带上从猎户小屋过来的衔接", () => {
    const { user } = openingMessages(quest, stage("s2_choice"), at("大草甸", "熊山口", { flags: ["quest_village1_ask", "quest_village1_s1"] }));
    expect(user).toContain("鱼定村·猎户小屋");
    expect(user).toContain("阿旺");
  });
});
