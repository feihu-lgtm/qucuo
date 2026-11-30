// tusi-line-1 改制验收：遭遇锚定真实、连续同地段不裸点、护送伏击真打。
import { describe, expect, it } from "vitest";
import quests from "./tusi-line-1.js";
import { questPlaceProblem } from "../../domain/rules/quests/questPlace.js";

const all = Object.values(quests.quest);

describe("土司线遭遇支跑腿改制", () => {
  it("全部 stage 锚定真实地点", () => {
    for (const q of all) {
      for (const stage of q.stages || []) {
        expect(stage.requireLocation, `${q.id}/${stage.id} 缺 requireLocation`).toBeTruthy();
        const place = `${stage.requireLocation.district}${stage.requireLocation.inner ? "·" + stage.requireLocation.inner : ""}`;
        expect(questPlaceProblem(place), `${q.id}/${stage.id} ${place}`).toBeNull();
      }
    }
  });

  it("同地连续段不得两段都裸点——后段须 cg/choices/真跑腿其一", () => {
    for (const q of all) {
      for (let i = 1; i < (q.stages || []).length; i++) {
        const prev = q.stages[i - 1], cur = q.stages[i];
        const samePlace = prev.requireLocation?.district === cur.requireLocation?.district
          && prev.requireLocation?.inner === cur.requireLocation?.inner;
        if (!samePlace) continue;
        const curHasMechanic = cur.isCgMoment || cur.choices?.length || cur.collect || cur.deliver;
        expect(curHasMechanic, `${q.id} ${prev.id}→${cur.id} 同地连点`).toBeTruthy();
      }
    }
  });

  it("护送伏击真打：combat 分支旗与原 completionFlag 一致", () => {
    const q4 = all.find((x) => x.id === "tusiline_4_husong");
    const s2 = q4.stages[1];
    expect(s2.choices?.[0]?.resolve).toBe("combat");
    expect(s2.choices?.[0]?.flag).toBe("quest_tusiline4_s2");
  });

  it("completionFlag 未动", () => {
    const q2 = all.find((x) => x.id === "tusiline_2_xueshan_dizi");
    expect(q2.stages.map((s) => s.completionFlag)).toEqual(["quest_tusiline2_s1", "quest_tusiline2_s2"]);
  });
});


describe("行为级地点锚定闸（候选通道真走）", () => {
  // 土司线全段 requireLocation 锚定（无 collect/deliver 段——伏击/决斗/告白走 choices·cg 机制，
  // 设计取舍见 PR 描述）。行为级验证：人不在锚定地点，推进候选不出；到了才出。
  it("不在锚定地点不出推进候选、到了才出", async () => {
    const { questAdvanceCandidates } = await import("../../domain/rules/quests/questAdvanceCandidates.js");
    const q = Object.values(quests.quest).find((x) => x.id === "tusiline_2_xueshan_dizi");
    const stage = q.stages[0];
    expect(stage.requireLocation).toBeTruthy();
    const progress = { [q.id]: { status: "active", currentStageIndex: 0, stageIndex: 0 } };
    const mk = (roomName, inner) => questAdvanceCandidates({
      questProgress: progress, room: { name: roomName, npcs: [] }, inv: [],
      innerRoomName: inner, quests: [q], questTriggerMode: "prompt",
    }).filter((c) => c.questId === q.id);
    // 错的据点不出
    expect(mk("锦官城", undefined).length).toBe(0);
    // 对据点错内层不出（若锚定了内层）
    if (stage.requireLocation.inner) {
      expect(mk(stage.requireLocation.district, "别的房间").length).toBe(0);
      expect(mk(stage.requireLocation.district, stage.requireLocation.inner).length).toBeGreaterThan(0);
    } else {
      expect(mk(stage.requireLocation.district, undefined).length).toBeGreaterThan(0);
    }
  });

  it("伏击段 combat 分支永不进叙事候选——必须真打", async () => {
    const { questAdvanceCandidates } = await import("../../domain/rules/quests/questAdvanceCandidates.js");
    const q = Object.values(quests.quest).find((x) => x.id === "tusiline_4_husong");
    const idx = q.stages.findIndex((s) => s.choices?.some((c) => c.resolve === "combat"));
    expect(idx).toBeGreaterThanOrEqual(0);
    const stage = q.stages[idx];
    const progress = { [q.id]: { status: "active", currentStageIndex: idx, stageIndex: idx } };
    // script 模式也不得把战斗旗漏进候选（混合分支防线）
    for (const mode of ["prompt", "script"]) {
      const cands = questAdvanceCandidates({
        questProgress: progress, room: { name: stage.requireLocation.district, npcs: [] }, inv: [],
        innerRoomName: stage.requireLocation.inner, quests: [q], questTriggerMode: mode,
      }).filter((c) => c.questId === q.id);
      const combatFlags = stage.choices.filter((c) => c.resolve === "combat").map((c) => c.flag);
      for (const f of combatFlags) {
        expect(cands.some((c) => c.flag === f), `${mode} 模式战斗旗 ${f} 不得候选`).toBe(false);
      }
    }
  });
});
