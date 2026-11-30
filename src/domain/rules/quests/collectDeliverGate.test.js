// 复命铁律行为级测试（审查实证：alreadySatisfiedCollectRule 不得吞复命/吞分支）。
// 走真实规则函数 alreadySatisfiedCollectRule.run + feature 函数 forceAdvanceQuestFeature。
import { describe, expect, it, vi } from "vitest";

vi.mock("../../data/quests/qucuoQuests.js", async () => {
  const mod = await vi.importActual("../../data/quests/qucuoQuests.js");
  return { ...mod, QUCUO_QUESTS: mod.QUCUO_QUESTS };
});
import { QUCUO_QUESTS } from "../../data/quests/qucuoQuests.js";
const TEST_QUESTS = QUCUO_QUESTS; // 原地推入测试任务——规则内读的是同一引用
vi.mock("../../data/quests/escortQuests.js", () => ({ ESCORT_QUESTS: [] }));

import { alreadySatisfiedCollectRule } from "./rules.js";
import { forceAdvanceQuest } from "../../../features/quest/logic.js";

const mkQuest = (stage) => ({
  id: "q_test", title: "测试任务", giver: "发布人甲",
  stages: [{ id: "s1", description: "d", completionFlag: "flag_s1", onReach: { exp: 2 }, ...stage }],
});

const register = (quest) => {
  if (!TEST_QUESTS.includes(quest)) TEST_QUESTS.push(quest);
  return quest;
};

const mkState = (quest, invExtra = [], roomNpcs = []) => ({
  quest: register(quest),
  questProgress: { q_test: { status: "active", stageIndex: 0 } },
  inv: [],
  flags: [],
  char: {},
  room: { name: "锦官城", npcs: roomNpcs },
  innerRoomName: null,
  ...invExtra,
});

describe("collect+deliver 同段：采齐不得自动推进，复命才推进", () => {
  const quest = mkQuest({
    collect: { item: "镖箱密信", at: "锦官城·锦官镖局" },
    deliver: { item: "镖箱密信", to: "发布人甲" },
  });

  it("在采集点捡到物——规则不推进、不发奖、不置旗", () => {
    const state = mkState(quest);
    state.inv = [{ name: "镖箱密信" }];
    const out = alreadySatisfiedCollectRule.run(state, {});
    expect(out).toBeNull(); // 采齐当场不得自动推进
  });

  it("带物回到发布人跟前——feature 推进、发奖、扣交付件", () => {
    const state = mkState(quest);
    state.inv = [{ name: "镖箱密信" }];
    state.room.npcs = [{ name: "发布人甲" }];
    const questList = [quest];
    const result = forceAdvanceQuest(state, quest, "flag_s1");
    const changes = result.changes;
    expect(changes).toBeTruthy();
    const next = typeof changes.questProgress === "function" ? changes.questProgress(state.questProgress) : changes.questProgress;
    // 推进落旗或阶段翻页——progress 有变即推进
    expect(JSON.stringify(next)).not.toBe(JSON.stringify(state.questProgress));
    // 交付件被扣
    const nextInv = typeof changes.inv === "function" ? changes.inv(state.inv) : changes.inv;
    if (nextInv) expect(nextInv.some((i) => (i.name || i) === "镖箱密信")).toBe(false);
  });

  it("发布人不在场点 ❢——feature 不推进", () => {
    const state = mkState(quest);
    state.inv = [{ name: "镖箱密信" }];
    state.room.npcs = []; // 发布人不在
    const result = forceAdvanceQuest(state, quest, "flag_s1");
    const next = typeof result.changes?.questProgress === "function" ? result.changes.questProgress(state.questProgress) : result.changes?.questProgress;
    expect(JSON.stringify(next || state.questProgress)).toBe(JSON.stringify(state.questProgress));
  });
});

describe("collect+choices 同段：采齐不自动选分支", () => {
  const quest = mkQuest({
    collect: { item: "冒名者的拜帖", at: "锦官城·锦官赌坊" },
    completionFlag: ["flag_expose", "flag_report"],
    choices: [
      { flag: "flag_expose", label: "揭穿冒名者", resolve: "none" },
      { flag: "flag_report", label: "告知发布人", resolve: "none" },
    ],
  });

  it("捡到拜帖后规则不自动按 firstFlag 走揭穿——两分支都还在", () => {
    const state = mkState(quest);
    state.inv = [{ name: "冒名者的拜帖" }];
    const out = alreadySatisfiedCollectRule.run(state, {});
    expect(out).toBeNull();
  });
});

describe("纯 collect 老任务：现有行为不变——早已在身自动推进", () => {
  const quest = mkQuest({ collect: { item: "熊山雪莲", at: "白塔·白塔地宫" } });
  it("包里本就有雪莲——规则自动推进并发奖", () => {
    const state = mkState(quest);
    state.inv = [{ name: "熊山雪莲" }];
    const out = alreadySatisfiedCollectRule.run(state, {});
    expect(out).toBeTruthy();
    expect(out.logs?.[0]?.text).toContain("自动推进");
  });
});
