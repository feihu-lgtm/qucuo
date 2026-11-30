// heifengzhai-1 改制验收：标题去编号、银锁片真跑腿、锚定真实存在、连锁无死锁。
import { describe, expect, it } from "vitest";
import quests from "./heifengzhai-1.js";
import { questPlaceProblem } from "../../domain/rules/quests/questPlace.js";

const all = Object.values(quests.quest);

describe("黑风寨线跑腿改制", () => {
  it("标题不含内部编号", () => {
    for (const q of all) {
      expect(q.title).not.toMatch(/^山\d/);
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

  it("银锁片是跑腿取件不是白拿：山2 s2 collect、onReach 不再直接发", () => {
    const q2 = all.find((x) => x.id === "heifengzhai_2_meimeidexiaoxi");
    const s2 = q2.stages[1];
    expect(s2.collect?.item).toBe("半块银锁片");
    expect((s2.onReach?.items || []).some((i) => i.name === "半块银锁片")).toBe(false);
    // 锁片不能放在黑风寨内——进寨本身要锁片（qucuoMap 门禁），放寨里是死锁
    expect(s2.collect.at.startsWith("黑风寨")).toBe(false);
  });

  it("山3 交付链不动：锁片交巴桑 keep", () => {
    const q3 = all.find((x) => x.id === "heifengzhai_3_shangshan");
    expect(q3.stages[0].deliver?.item).toBe("半块银锁片");
    expect(q3.stages[0].deliver?.to).toBe("巴桑");
    expect(q3.stages[0].deliver?.keep).toBe(true);
  });

  it("多段任务无同地连点：山4 两段分处岩洞与狼曲河谷", () => {
    const q4 = all.find((x) => x.id === "heifengzhai_4_guanjiadetongjiling");
    const places = q4.stages.map((st) => st.requireLocation ? `${st.requireLocation.district}/${st.requireLocation.inner || "*"}` : null);
    expect(places[0]).not.toBeNull();
    expect(places[1]).not.toBeNull();
    expect(places[0]).not.toBe(places[1]);
  });

  it("completionFlag 未动", () => {
    const q1 = all.find((x) => x.id === "heifengzhai_1_wolu_yufei");
    expect(q1.stages[0].completionFlag).toEqual(["quest_heifengzhai1_a", "quest_heifengzhai1_b", "quest_heifengzhai1_c"]);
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
