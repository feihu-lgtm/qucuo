// 暂且放下：不推进不关线、记搁置、清开场让下次进门写重逢；推进后搁置自然失效；一次进门只挑一段自动开场。
import { describe, expect, it } from "vitest";
import { QUCUO_QUESTS } from "../../data/quests/qucuoQuests.js";
import { isShelved, pickAutoOpening, shelveMessages, shelveQuestChanges, shelvedAt } from "./questShelve.js";
import { markOpeningPlayed, needsOpening, openingMessages } from "./sceneBridge.js";

const quest = QUCUO_QUESTS.find((q) => q.id === "village1_lubujianbuping");
const [s0, s1] = quest.stages;
const leave = s0.choices.find((c) => c.shelve);
const apply = (state, changes) => ({ ...state, questProgress: changes.questProgress(state.questProgress), varTree: changes.varTree(state.varTree) });

describe("暂且放下", () => {
  it("没接过的任务告辞：建进度停在本段、记搁置、清本段开场，不推进不关线", () => {
    let state = { questProgress: {}, varTree: markOpeningPlayed({}, quest, s0, 3), room: { name: "鱼定村" }, innerRoomName: "猎户小屋", flags: [] };
    state = apply(state, shelveQuestChanges(quest, s0, leave, 5));
    const p = state.questProgress[quest.id];
    expect(p).toMatchObject({ status: "active", currentStageIndex: 0 });
    expect(shelvedAt(state, quest)).toMatchObject({ stageId: "s0_enter", label: "打扰了，告辞", turn: 5 });
    expect(isShelved(state, quest)).toBe(true);
    expect(needsOpening(state, quest, s0)).toBe(true);
  });

  it("回来写重逢而不重演开场；说过不管的段同样先写重逢", () => {
    let state = { questProgress: { [quest.id]: { status: "active", currentStageIndex: 1 } }, varTree: {}, flags: ["quest_village1_ask"], room: { name: "鱼定村" }, innerRoomName: "猎户小屋" };
    const decline = s1.choices.find((c) => c.flag === "quest_village1_decline");
    state = apply(state, shelveQuestChanges(quest, s1, decline, 9));
    expect(needsOpening(state, quest, s1)).toBe(true);
    const { user } = openingMessages(quest, s1, state);
    expect(user).toContain("【重逢】");
    expect(user).toContain("不关我的事");
    expect(user).not.toContain("开场要写");
  });

  it("推进到下一段后搁置自然失效", () => {
    const state = { questProgress: { [quest.id]: { status: "active", currentStageIndex: 2, shelved: { stageId: "s1_decide" } } } };
    expect(isShelved(state, quest)).toBe(false);
  });

  it("放下这一刻的提示词：写到转身要走为止，不挽留", () => {
    const { user, sys } = shelveMessages(quest, s0, leave);
    expect(user).toContain("打扰了，告辞");
    expect(sys).toContain("写到你转身要走为止");
  });
});

describe("一次进门只自动演一段", () => {
  it("已在办的先于没接过的；没有待开场的返回空", () => {
    const fresh = { quest: { id: "a" }, isNewlyGiven: true, awaitingOpening: true };
    const ongoing = { quest: { id: "b" }, isNewlyGiven: false, awaitingOpening: true };
    expect(pickAutoOpening([fresh, ongoing])).toBe(ongoing);
    expect(pickAutoOpening([{ ...fresh, awaitingOpening: false }])).toBeNull();
  });
});
