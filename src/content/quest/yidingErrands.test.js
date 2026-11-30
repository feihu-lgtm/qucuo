// yiding-1 改制验收：标题去编号、锚定真实、采买/陷阱真跑腿、选项与旗子未动。
import { describe, expect, it } from "vitest";
import quests from "./yiding-1.js";
import { questPlaceProblem } from "../../domain/rules/quests/questPlace.js";

const all = Object.values(quests.quest);

describe("鱼定村主线跑腿改制", () => {
  it("标题不含内部编号", () => {
    for (const q of all) {
      expect(q.title).not.toMatch(/^村\d/);
      expect(q.title).not.toContain("·");
    }
  });

  it("锚定与 collect 地点真实存在", () => {
    for (const q of all) {
      for (const stage of q.stages || []) {
        if (stage.requireLocation?.inner) {
          const place = `${stage.requireLocation.district}·${stage.requireLocation.inner}`;
          expect(questPlaceProblem(place), `${q.id}/${stage.id} ${place}`).toBeNull();
        }
        const entries = stage.collect ? (Array.isArray(stage.collect) ? stage.collect : [stage.collect]) : [];
        for (const c of entries) expect(questPlaceProblem(c.at), `${q.id}/${stage.id} collect ${c.at}`).toBeNull();
      }
    }
  });

  it("村4 采买是真跑腿：天下商行配齐货担、熊山口真走这道口", () => {
    const q4 = all.find((x) => x.id === "village4_zahuoshangren_jinhuonan");
    expect(q4.stages[1].collect?.item).toBe("赵记进货货担");
    expect(q4.stages[1].requireLocation?.inner).toBe("天下商行");
    expect(q4.stages[2].requireLocation?.inner).toBe("熊山口");
  });

  it("村5 实践猎杀要真出货", () => {
    const q5 = all.find((x) => x.id === "village5_laolieshu_chuanren");
    expect(q5.stages[0].requireLocation?.inner).toBe("草甸边缘");
    expect(q5.stages[1].collect?.item).toBe("陷阱捕获的猎物");
  });

  it("completionFlag 与 choices 未动", () => {
    const q1 = all.find((x) => x.id === "village1_lubujianbuping");
    expect(q1.stages[1].completionFlag).toEqual(["quest_village1_s2_a", "quest_village1_s2_b", "quest_village1_s2_c"]);
    const q6 = all.find((x) => x.id === "village6_jieshichongli");
    expect(q6.stages[1].choices).toHaveLength(3);
  });
});
