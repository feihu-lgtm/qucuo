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
    expect(q1.stages.find((s) => s.id === "s2_choice").completionFlag).toEqual(["quest_village1_s2_a", "quest_village1_s2_b", "quest_village1_s2_c"]);
    const q6 = all.find((x) => x.id === "village6_jieshichongli");
    expect(q6.stages[1].choices).toHaveLength(3);
  });
});


describe("行为级三态（复命闸真走）", () => {
  it("空手不过/收件人不在场不过/齐了才过", async () => {
    const { questAdvanceBlocker } = await import("../../domain/rules/quests/legworkGate.js");
    const all = Object.values(quests.quest);
    // 优先挑 deliver 段；没有则退到 collect 段验两态
    let hit = null;
    for (const q of all) {
      for (const stage of q.stages || []) {
        if (stage.deliver) { hit = { q, stage }; break; }
      }
      if (hit) break;
    }
    const mkState = (inv, npcs) => ({ inv, room: { name: "无内层测试据点", npcs }, innerRoomName: undefined, flags: [], varTree: {} });
    if (hit) {
      const { q, stage } = hit;
      // 空手不过
      expect(questAdvanceBlocker(mkState([], []), q, stage)).not.toBeNull();
      // 收件人不在场不过（物在包也不行）
      expect(questAdvanceBlocker(mkState([{ name: stage.deliver.item }], []), q, stage)).not.toBeNull();
      // 齐了才过——collect 物也全部备齐
      const inv = [{ name: stage.deliver.item }];
      for (const c of Array.isArray(stage.collect) ? stage.collect : stage.collect ? [stage.collect] : []) {
        if (c?.item) inv.push({ name: c.item });
      }
      const npcs = [{ name: stage.deliver.to }];
      expect(questAdvanceBlocker(mkState(inv, npcs), q, stage)).toBeNull();
    } else {
      let hitC = null;
      for (const q of all) {
        for (const stage of q.stages || []) {
          if (stage.collect && !stage.deliver) { hitC = { q, stage }; break; }
        }
        if (hitC) break;
      }
      expect(hitC, "本文件应有 collect 或 deliver 段").not.toBeNull();
      const c = Array.isArray(hitC.stage.collect) ? hitC.stage.collect[0] : hitC.stage.collect;
      expect(questAdvanceBlocker(mkState([], []), hitC.q, hitC.stage)).not.toBeNull();
      expect(questAdvanceBlocker(mkState([{ name: c.item }], []), hitC.q, hitC.stage)).toBeNull();
    }
  });

  it("采集物真落在 collect.at 据点地上（pendingGroundItems 真走）", async () => {
    const { pendingGroundItems } = await import("../../domain/rules/quests/collect.js");
    const { getCurrentStage } = await import("../../domain/rules/quests/questEngine.js");
    const { questPlaceDistrict } = await import("../../domain/rules/quests/questPlace.js");
    const all = Object.values(quests.quest);
    for (const q of all) {
      for (let idx = 0; idx < (q.stages || []).length; idx++) {
        const stage = q.stages[idx];
        const entries = Array.isArray(stage.collect) ? stage.collect : stage.collect ? [stage.collect] : [];
        for (const c of entries) {
          if (!c?.item || !c?.at) continue;
          const district = questPlaceDistrict(c.at);
          const spawned = pendingGroundItems(district, {
            questProgress: { [q.id]: { status: "active", currentStageIndex: idx, stageIndex: idx } },
            quests: [q], getCurrentStage, inv: [], roomItems: [], flags: ["x"], varTree: {},
          });
          expect(spawned.some((it) => it.name === c.item), `${q.id}#${stage.id} 的「${c.item}」应撒在${district}`).toBe(true);
        }
      }
    }
  });
});
