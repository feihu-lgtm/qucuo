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
