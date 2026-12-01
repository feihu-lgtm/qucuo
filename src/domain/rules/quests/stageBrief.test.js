// 任务栏须写清每段的目标、剧情、要点概括与要满足的条件（用户要求：所有任务都要）。
import { describe, expect, it } from "vitest";
import { QUCUO_QUESTS } from "../../data/quests/qucuoQuests.js";
import { questStageBrief, questStageConditions } from "./stageBrief.js";

const ERRAND = {
  id: "q_brief", title: "凤隐于青", giver: "柳青鸢",
  stages: [
    { id: "s1", description: "去码头取回镖箱", completionFlag: "f1", collect: { item: "镖箱密信", at: "锦官城·码头", hint: "箱底夹层" } },
    { id: "s2", description: "把密信交给柳青鸢", completionFlag: "f2", deliver: { item: "镖箱密信", to: "柳青鸢" }, onReach: { exp: 3, money: 20 } },
    { id: "s3", description: "在血刀营地会面", completionFlag: "f3", requireLocation: { district: "大草甸", inner: "血刀营地" } },
  ],
};

describe("questStageBrief", () => {
  it("collect：未取到 ○，取到 ✓，带出地点与提示", () => {
    const [cond] = questStageConditions(ERRAND, ERRAND.stages[0], { inv: [] });
    expect(cond).toMatchObject({ met: false, hint: "箱底夹层" });
    expect(cond.label).toContain("锦官城·码头");
    expect(questStageConditions(ERRAND, ERRAND.stages[0], { inv: [{ name: "镖箱密信" }] })[0].met).toBe(true);
  });

  it("deliver：东西在身与收件人在场分两条判定", () => {
    const away = questStageConditions(ERRAND, ERRAND.stages[1], { inv: [{ name: "镖箱密信" }], room: { name: "锦官城", npcs: [] } });
    expect(away.map((c) => c.met)).toEqual([true, false]);
    const here = questStageConditions(ERRAND, ERRAND.stages[1], { inv: [{ name: "镖箱密信" }], room: { name: "锦官城", npcs: [{ name: "柳青鸢" }] } });
    expect(here.map((c) => c.met)).toEqual([true, true]);
  });

  it("锚定地点：内层房间也要对上", () => {
    const stage = ERRAND.stages[2];
    expect(questStageConditions(ERRAND, stage, { room: { name: "大草甸" }, innerRoomName: null })[0].met).toBe(false);
    expect(questStageConditions(ERRAND, stage, { room: { name: "大草甸" }, innerRoomName: "血刀营地" })[0].met).toBe(true);
  });

  it("无锚点无交付：要回委托人跟前复命", () => {
    const conds = questStageConditions(ERRAND, { id: "x", description: "d", completionFlag: "x" }, { room: { name: "锦官城", npcs: [] } });
    expect(conds).toEqual([{ label: "回柳青鸢跟前复命", met: false }]);
  });

  it("概括写明段数、委托人与本段酬劳；剧情取本段描述", () => {
    const brief = questStageBrief(ERRAND, ERRAND.stages[1], {}, 1);
    expect(brief.story).toBe("把密信交给柳青鸢");
    expect(brief.summary).toEqual(["第 2/3 段", "委托人：柳青鸢", "本段酬劳：20两、经验3"]);
    expect(brief.goal).toContain("亲手交给柳青鸢");
  });

  it("全游戏每个任务的每一段都有目标、剧情和至少一条条件", () => {
    const missing = [];
    const eventOnly = [];
    for (const quest of QUCUO_QUESTS.filter((q) => q.stages?.length)) {
      quest.stages.forEach((stage, index) => {
        const brief = questStageBrief(quest, stage, {}, index);
        if (!brief.goal || !brief.story || !brief.conditions.length) missing.push(`${quest.id}#${stage.id}`);
        if (brief.conditions.every((entry) => entry.event)) eventOnly.push(`${quest.id}#${stage.id}`);
      });
    }
    expect(missing).toEqual([]);
    // 只靠系统事件推进、写不出结构化条件的段：存量 12，只减不增。
    expect(eventOnly.length).toBeLessThanOrEqual(12);
  });

  it("事件段如实写「待达成」，完成旗落下才打勾；有分支则列出可选的路", () => {
    const stage = { id: "e", description: "子夜变故", playerHint: "子夜留在跑马场", completionFlag: "ev_done" };
    const quest = { id: "q_ev", title: "子夜", giver: null, stages: [stage] };
    expect(questStageConditions(quest, stage, { flags: [] })).toEqual([{ label: "子夜留在跑马场", met: false, event: true }]);
    expect(questStageConditions(quest, stage, { flags: ["ev_done"] })[0].met).toBe(true);
    const fork = { ...stage, choices: [{ label: "出手" }, { label: "袖手" }] };
    const cond = questStageConditions(quest, fork, {})[0];
    expect(cond.label).toBe("至少一条路走得通：出手 / 袖手");
    expect(cond.met).toBe(true);
  });

  const questById = (id) => QUCUO_QUESTS.find((q) => q.id === id);
  const stageOf = (quest, id) => quest.stages.find((stage) => stage.id === id);

  it("分支要东西时写明谁锁着：寒疾一碗汤没带驱寒膏，药堂方那条标「需带着」", () => {
    const quest = questById("xueshan_2_hanji_tang");
    const stage = quest.stages.find((s) => s.choices?.some((c) => c.requiresItems?.includes("达摩驱寒膏")));
    const at = { room: { name: "雪山派", npcs: [] }, innerRoomName: "内堂", inv: [], flags: [] };
    const branch = questStageConditions(quest, stage, at).find((c) => c.label.startsWith("至少一条路"));
    expect(branch.hint).toContain("照喇嘛庙达摩药堂的温补方调理（需带着「达摩驱寒膏」）");
    expect(questStageBrief(quest, stage, at).summary.some((line) => line.includes("（需带着「达摩驱寒膏」）"))).toBe(true);
    const withSalve = { ...at, inv: [{ name: "达摩驱寒膏" }] };
    expect(questStageConditions(quest, stage, withSalve).find((c) => c.label.startsWith("至少一条路")).hint).toBeUndefined();
  });

  it("雪豹第一段看七灵占五，不看站在村口", () => {
    const quest = questById("snow_leopard_quest");
    const stage = stageOf(quest, "s1");
    const atGate = { room: { name: "鱼定村", npcs: [] }, innerRoomName: "村口", flags: [] };
    expect(questStageConditions(quest, stage, atGate)).toEqual([expect.objectContaining({ label: "七样灵性占得五样（0/5）", met: false })]);
    const five = ["meat", "scratch", "village", "strength", "duel"].map((k) => `snow_spirit_${k}`);
    expect(questStageConditions(quest, stage, { flags: five })[0]).toMatchObject({ label: "七样灵性占得五样（5/5）", met: true });
  });

  it("分支酬劳照实际落账算：赤炉缺炭选冷炭净得 90 两", () => {
    const quest = questById("sanxingpai_side_2_chiluhuo");
    const stage = quest.stages.find((s) => s.onReach?.byFlag?.quest_sxs2_cold);
    const cold = stage.choices.find((c) => c.flag === "quest_sxs2_cold");
    const line = questStageBrief(quest, stage, {}).summary.find((l) => l.includes(`「${cold.label}」`));
    expect(line).toContain("90两");
    expect(line).not.toContain("150两");
  });
});
