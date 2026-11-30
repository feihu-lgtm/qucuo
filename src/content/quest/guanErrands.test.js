// 任务改制验收（用户原话：「需要我去某地做某事 然后回来复命 才是推进」）：
// 柳青鸢线每段都要真跑腿——collect 没到手/deliver 没送到，点 ❢ 不推进不发奖；
// 标题不得带内部编号。
import { describe, expect, it } from "vitest";
import quests from "./jinguancheng-1.js";
import { allCollected } from "../../domain/rules/quests/collect.js";
import { questPlaceProblem } from "../../domain/rules/quests/questPlace.js";

const guan1 = quests.quest.jinguancheng_guan1_xinren;
const all = Object.values(quests.quest);

describe("柳青鸢线跑腿改制", () => {
  it("标题不含内部编号", () => {
    for (const q of all) {
      expect(q.title).not.toMatch(/^官\d/);
      expect(q.title).not.toMatch(/[官花峨丐]\d[-·A-Z]/);
    }
    expect(guan1.title).toBe("凤隐于青");
  });

  it("guan1 五段全部有真跑腿（collect 或 deliver）且无连续两段点击即过", () => {
    for (const stage of guan1.stages) {
      const hasLegwork = !!(stage.collect || stage.deliver);
      expect(hasLegwork, `stage ${stage.id} 缺跑腿`).toBe(true);
    }
  });

  it("collect 地点全部真实存在于地图内层房间", () => {
    for (const q of all) {
      for (const stage of q.stages) {
        const entries = stage.collect ? (Array.isArray(stage.collect) ? stage.collect : [stage.collect]) : [];
        for (const c of entries) {
          const problem = questPlaceProblem(c.at);
          expect(problem, `${q.id}/${stage.id} collect.at「${c.at}」：${problem}`).toBeNull();
        }
      }
    }
  });

  it("采集物没到手 allCollected 为 false——点 ❢ 过不了闸", () => {
    const s1 = guan1.stages[0];
    expect(allCollected(s1, [])).toBe(false);
    expect(allCollected(s1, [{ name: "镖箱密信" }])).toBe(true);
  });

  it("deliver 闸齐备：交付物指定、收件人是柳青鸢", () => {
    const s1 = guan1.stages[0];
    expect(s1.deliver?.to).toBe("柳青鸢");
    expect(s1.deliver?.item).toBe("镖箱密信");
  });

  it("choices/isCgMoment 段保留机制但前置跑腿", () => {
    const s5 = guan1.stages[4];
    expect(s5.choices?.length).toBe(2); // 揭穿/告知二选一保留
    expect(s5.collect?.item).toBeTruthy(); // 须先去赌坊拿实证
    const guan2 = quests.quest.jinguancheng_guan2_guitu;
    expect(guan2.stages[0].isCgMoment).toBe(true);
    expect(guan2.stages[0].collect).toBeTruthy();
    expect(guan2.stages[0].choices?.length).toBe(2);
  });

  it("completionFlag 与奖励结构未动", () => {
    expect(guan1.stages[0].completionFlag).toBe("quest_guan1_s1");
    expect(guan1.stages[0].onReach.exp).toBe(2);
    expect(guan1.stages[4].completionFlag).toEqual(["quest_guan1_s5_expose", "quest_guan1_s5_report"]);
  });
});
