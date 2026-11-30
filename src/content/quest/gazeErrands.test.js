// gaze-1 改制验收：标题去编号、采药真跑腿、复命才推进。
import { describe, expect, it } from "vitest";
import quests from "./gaze-1.js";
import { questPlaceProblem } from "../../domain/rules/quests/questPlace.js";

const all = Object.values(quests.quest);

describe("嘎则线跑腿改制", () => {
  it("标题不含内部编号", () => {
    for (const q of all) {
      expect(q.title).not.toMatch(/^虎\d/);
      expect(q.title).not.toContain("·");
    }
  });

  it("锚定与 collect 地点真实存在", () => {
    for (const q of all) {
      for (const stage of q.stages || []) {
        if (stage.at) expect(questPlaceProblem(stage.at), `${q.id}/${stage.id} ${stage.at}`).toBeNull();
        const entries = stage.collect ? (Array.isArray(stage.collect) ? stage.collect : [stage.collect]) : [];
        for (const c of entries) expect(questPlaceProblem(c.at), `${q.id}/${stage.id} collect ${c.at}`).toBeNull();
      }
    }
  });

  it("下山采药：草药须真采到手、交进巴桑手里才推进", () => {
    const q2 = all.find((x) => x.id === "gaze_2_xiashan");
    expect(q2.stages[0].collect?.item).toBe("止咳草药");
    expect(q2.stages[1].deliver?.item).toBe("止咳草药");
    expect(q2.stages[1].deliver?.to).toBe("巴桑");
    expect(q2.stages[1].isCgMoment).toBe(true); // 表白戏 cg 机制保留
  });

  it("离别两段不同地：后山草坡系乳牙、寨门口告别，不同地连点", () => {
    const q3 = all.find((x) => x.id === "gaze_3_buhuan");
    const inners = q3.stages.map((st) => st.requireLocation?.inner);
    expect(inners[0]).toBe("后山草坡");
    expect(inners[1]).toBe("寨门");
  });

  it("completionFlag 未动", () => {
    const q2 = all.find((x) => x.id === "gaze_2_xiashan");
    expect(q2.stages[0].completionFlag).toBe("quest_gaze2_s1");
    expect(q2.stages[1].completionFlag).toBe("quest_gaze2_s2");
  });
});
