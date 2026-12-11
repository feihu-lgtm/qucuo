import { describe, expect, it } from "vitest";
import { QUCUO_QUESTS } from "../../data/quests/qucuoQuests.js";
import { questStageBrief, nextStageHintLine } from "./stageBrief.js";
import { questNotYetReason } from "./legworkGate.js";
import { materializeFacts } from "../effects/materializeFacts.js";

describe("全库任务清晰度与管线守卫", () => {
  it("全部任务的每个阶段都有非空 playerHint（不留无指引黑盒阶段）", () => {
    const missing = [];
    for (const q of QUCUO_QUESTS) {
      for (let i = 0; i < (q.stages || []).length; i++) {
        const st = q.stages[i];
        if (!st?.playerHint || !String(st.playerHint).trim()) {
          missing.push(`${q.id}[${i}:${st?.id || "?"}]`);
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it("凡带 requireLocation 的阶段，questStageBrief.goal 与 nextStageHintLine 均显式标明目标地点", () => {
    const missingPlace = [];
    for (const q of QUCUO_QUESTS) {
      for (let i = 0; i < (q.stages || []).length; i++) {
        const st = q.stages[i];
        const rl = st?.requireLocation;
        if (!rl?.district) continue;
        const brief = questStageBrief(q, st, {});
        const needle = rl.inner || rl.district;
        if (!brief?.goal?.includes(needle)) {
          missingPlace.push(`${q.id}[${i}:${st.id}] -> ${brief?.goal}`);
        }
        const nextLine = nextStageHintLine(q, { status: "active", currentStageIndex: i });
        expect(nextLine?.text).toContain("下一步");
        expect(nextLine?.text).toContain(needle);
      }
    }
    expect(missingPlace).toEqual([]);
  });

  it("questNotYetReason 给出明确去向或条件，绝不返回模糊的「这一步还没到时候」", () => {
    const act1 = QUCUO_QUESTS.find((q) => q.id === "sutang_1_xibian");
    const s3 = act1.stages.find((s) => s.id === "s3_pot");
    const wrongRoom = {
      room: { name: "鱼定村", npcs: [] },
      innerRoomName: "歇马居",
      inv: [],
      flags: [],
      varTree: {},
    };
    const msgPlace = questNotYetReason(wrongRoom, act1, s3, s3.completionFlag);
    expect(msgPlace).toContain("鱼定村·村口");
    expect(msgPlace).not.toContain("还没到时候");

    const rightRoomNoPot = {
      room: { name: "鱼定村", npcs: [{ name: "苏唐" }] },
      innerRoomName: "村口",
      inv: [],
      flags: [],
      varTree: {},
    };
    const msgItem = questNotYetReason(rightRoomNoPot, act1, s3, s3.completionFlag);
    expect(msgItem).toContain("苏家老铜锅");
    expect(msgItem).toContain("废弃小屋");
    expect(msgItem).not.toContain("还没到时候");
  });

  it("AI 通过 ADVANCE_QUEST 推进任务时，日志同时输出「下一步」明确指引", () => {
    const act1 = QUCUO_QUESTS.find((q) => q.id === "sutang_1_xibian");
    const state = {
      char: { name: "荆棘", hp: [200, 200], exp: 0, money: 0 },
      inv: [],
      flags: [],
      time: 10,
      questProgress: { sutang_1_xibian: { questId: "sutang_1_xibian", status: "active", currentStageIndex: 0 } },
      varTree: { 世界: {}, 角色: {} },
      room: { name: "鱼定村", npcs: [{ name: "苏唐" }] },
      innerRoomName: "村口",
    };
    const res = materializeFacts(state, [{ op: "ADVANCE_QUEST", questId: act1.id, questTitle: act1.title, flag: "quest_sutang1_gather" }]);
    const texts = (res.logs || []).map((l) => l.text);
    expect(texts.some((t) => t.includes("任务推进") && t.includes("溪边借灶"))).toBe(true);
    expect(texts.some((t) => t.includes("下一步") && t.includes("鱼定村·村口"))).toBe(true);
  });
  it("进度号落后时，「下一步」按旗所属那一段的下一段报，不重报早已走过的三选一（12-11 苏唐接锅）", () => {
    const act1 = QUCUO_QUESTS.find((q) => q.id === "sutang_1_xibian");
    const state = {
      char: { name: "荆棘", hp: [200, 200], exp: 0, money: 0 },
      inv: [],
      flags: ["quest_sutang1_gather", "quest_sutang1_help_win"],
      time: 10,
      questProgress: { sutang_1_xibian: { questId: "sutang_1_xibian", status: "active", currentStageIndex: 1 } },
      varTree: { 世界: {}, 角色: {} },
      room: { name: "鱼定村", npcs: [{ name: "苏唐" }] },
      innerRoomName: "村口",
    };
    const res = materializeFacts(state, [{ op: "ADVANCE_QUEST", questId: act1.id, questTitle: act1.title, flag: "quest_sutang1_pot" }]);
    const hint = (res.logs || []).map((l) => l.text).find((t) => t.includes("下一步"));
    expect(hint).toContain("找苏唐把话说完");
    expect(hint).not.toContain("袖手旁观");
  });
});

