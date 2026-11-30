// yudingcun-1 改制行为验收（同 guanErrands 口径）。
import { describe, expect, it } from "vitest";
import quests from "./yudingcun-1.js";
import { allCollected } from "../../domain/rules/quests/collect.js";
import { questPlaceProblem } from "../../domain/rules/quests/questPlace.js";

const all = Object.values(quests.quest);

describe("鱼定村支线跑腿改制", () => {
  it("标题不含内部编号", () => {
    for (const q of all) {
      expect(q.title).not.toMatch(/^(村支|村|山|虎|官|花|峨|丐)\d/)
      expect(q.title).not.toMatch(/·/);
    }
  });

  it("无连续两段点击即过（除 combat/cg 机制段外须有 collect 或 deliver 或前置跑腿段）", () => {
    for (const q of all) {
      let prevBare = false;
      for (const stage of q.stages || []) {
        const hasLegwork = !!(stage.collect || stage.deliver || stage.requireLocation);
        const isMech = !!(stage.choices?.length && !stage.collect && !stage.deliver) || stage.isCgMoment;
        const bare = !hasLegwork && !isMech && !stage.choices?.length;
        // choices 段本身靠前一章跑腿铺垫（firstBare 不累计），裸段不得连续
        expect(bare && prevBare, `${q.id} 连续裸段`).toBe(false);
        prevBare = bare;
      }
    }
  });

  it("collect 地点真实存在", () => {
    for (const q of all) {
      for (const stage of q.stages || []) {
        const entries = stage.collect ? (Array.isArray(stage.collect) ? stage.collect : [stage.collect]) : [];
        for (const c of entries) {
          expect(questPlaceProblem(c.at), `${q.id}/${stage.id} ${c.at}`).toBeNull();
        }
      }
    }
  });

  it("side1 复命闸：没割熊掌 allCollected 为 false", () => {
    const q = all.find((x) => x.id === "yudingcun_side1_yushan_chuhuan");
    const s2 = q.stages[1];
    expect(allCollected(s2, [])).toBe(false);
    expect(allCollected(s2, [{ name: "狂熊的熊掌" }])).toBe(true);
    expect(s2.deliver?.to).toBe("老猎户");
    expect(s2.choices?.length).toBe(2); // 分熊皮/自留二选一保留
  });

  it("completionFlag 未动", () => {
    const q = all.find((x) => x.id === "yudingcun_side1_yushan_chuhuan");
    expect(q.stages[1].completionFlag).toEqual(["quest_ydside1_share", "quest_ydside1_keep"]);
  });
});
