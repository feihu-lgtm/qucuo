// jinguancheng-2 改制验收（同 guanErrands 口径）。
import { describe, expect, it } from "vitest";
import quests from "./jinguancheng-2.js";
import { questPlaceProblem } from "../../domain/rules/quests/questPlace.js";

const all = Object.values(quests.quest);

describe("锦官城支线跑腿改制", () => {
  it("标题不含内部编号", () => {
    for (const q of all) {
      expect(q.title).not.toMatch(/^官支\d/);
      expect(q.title).not.toContain("·");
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

  it("查案线：货单/副册/药水瓶实证链齐备，复命 deliver 指对收件人", () => {
    const zhi2 = all.find((x) => x.id === "jinguancheng_zhi2_tianduanxian");
    expect(zhi2.stages[1].collect?.item).toBe("暗运精铁货单");
    expect(zhi2.stages[2].deliver?.item).toBe("暗运精铁货单");
    expect(zhi2.stages[2].deliver?.to).toBe("裴九江");
    expect(zhi2.stages[2].choices?.length).toBe(2); // 隐去/皆报二选一保留
    const zhi3 = all.find((x) => x.id === "jinguancheng_zhi3_hongmotuming");
    expect(zhi3.stages[1].collect?.item).toBe("田界复原副册");
    expect(zhi3.stages[3].deliver?.to).toBe("沈归尘");
  });

  it("completionFlag 未动", () => {
    const zhi2 = all.find((x) => x.id === "jinguancheng_zhi2_tianduanxian");
    expect(zhi2.stages[2].completionFlag).toEqual(["quest_jgzhi2_hide", "quest_jgzhi2_both"]);
  });
});
