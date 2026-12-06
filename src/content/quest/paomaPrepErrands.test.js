// #752 U7 筹备支线行为验收：彩旗与账册 / 试马与暗桩。
// 相位门只拦「能不能接」；复命闸三态真走；collect 地点真实存在；一次性完结；
// 梅朵 paoma_prep_meiduo_done 真接进跑马三段首段胜率 +10。
import { describe, expect, it } from "vitest";
import quests from "./paomadahui-1.js";
import { questPlaceProblem } from "../../domain/rules/quests/questPlace.js";
import { isQuestGateOpen } from "../../domain/rules/quests/questEngine.js";
import { questAdvanceBlocker } from "../../domain/rules/quests/legworkGate.js";
import { forceAdvanceQuest } from "../../features/quest/logic.js";
import { resolveHorseRace } from "../../domain/rules/festival/rules.js";
import { settleEnterContest } from "../../features/festival/logic.js";
import { contestFlag } from "../../domain/data/festival/festivalData.js";
import { seededRand } from "../../utils/seededRandom.js";

const caidan = quests.quest.paoma_prep_caidan;
const meiduo = quests.quest.paoma_prep_meiduo;
const t = (day, hour) => (day - 1) * 24 + hour; // getGameDayFromTime 同口径：第 1 天 = t 0-23

describe("格式验收", () => {
  it("标题无内部编号、不在面板接单（giver 真人）", () => {
    for (const q of [caidan, meiduo]) {
      expect(q.title).not.toMatch(/\d/);
      expect(["才旦", "梅朵"]).toContain(q.giver);
      expect(q.type).toBe("QT_CHAIN");
    }
  });

  it("collect 地点真实存在（玉泉小栈/集市外围/跑马场/达摩药堂）", () => {
    for (const q of [caidan, meiduo]) {
      for (const stage of q.stages) {
        if (!stage.collect) continue;
        expect(questPlaceProblem(stage.collect.at), `${q.id}/${stage.id} ${stage.collect.at}`).toBeNull();
      }
    }
  });

  it("无连续裸点段：每段都有 collect 或 deliver 真跑腿", () => {
    for (const q of [caidan, meiduo]) {
      for (const stage of q.stages) {
        expect(!!(stage.collect || stage.deliver), `${q.id}/${stage.id}`).toBe(true);
      }
    }
  });

  it("任务栏出口不含「提示词」字样（#763 复核：description 会原样进 stageBrief story/goal）", async () => {
    const { questStageBrief } = await import("../../domain/rules/quests/stageBrief.js");
    for (const q of [caidan, meiduo]) {
      expect(q.description).not.toContain("提示词");
      q.stages.forEach((stage, i) => {
        expect(stage.description).not.toContain("提示词");
        const brief = questStageBrief(q, stage, {}, i);
        expect(brief.story, `${q.id}/${stage.id} story`).not.toContain("提示词");
        expect(brief.goal, `${q.id}/${stage.id} goal`).not.toContain("提示词");
      });
    }
  });
});

describe("相位门：只在 prep 可接（C 验收）", () => {
  it("prep 第 25 天可接；idle 第 10 天、active 正日都不可接", () => {
    for (const q of [caidan, meiduo]) {
      expect(isQuestGateOpen(q, {}, [], {}, t(25, 10)), "prep").toBe(true);
      expect(isQuestGateOpen(q, {}, [], {}, t(10, 10)), "idle").toBe(false);
      expect(isQuestGateOpen(q, {}, [], {}, t(30, 10)), "active").toBe(false);
    }
  });

  it("已接下的跨过正日照常进行（progress 存在即不受相位拦）", () => {
    const prog = { paoma_prep_caidan: { status: "active", currentStageIndex: 0 } };
    expect(isQuestGateOpen(caidan, prog, [], {}, t(30, 10))).toBe(true);
  });
});

describe("复命闸三态真走（用户铁律）", () => {
  const mkState = (qid, stageIdx, inv, npcs) => ({
    questProgress: { [qid]: { status: "active", currentStageIndex: stageIdx } },
    inv, flags: [], char: {},
    room: { name: "鱼定村", npcs },
    innerRoomName: null,
    varTree: {},
  });

  it("才旦 s2：空手/陆福生不在场不过，带彩旗包当面交才过", () => {
    const bare = mkState("paoma_prep_caidan", 1, [], [{ name: "管家·陆福生" }]);
    expect(questAdvanceBlocker(bare, caidan, caidan.stages[1])).not.toBeNull();
    expect(forceAdvanceQuest(bare, caidan, "paoma_caidan_flags_delivered").changes).toEqual({});

    const noNpc = mkState("paoma_prep_caidan", 1, [{ name: "筹备彩旗包" }], []);
    expect(forceAdvanceQuest(noNpc, caidan, "paoma_caidan_flags_delivered").changes).toEqual({});

    const ok = mkState("paoma_prep_caidan", 1, [{ name: "筹备彩旗包" }], [{ name: "管家·陆福生" }]);
    const r = forceAdvanceQuest(ok, caidan, "paoma_caidan_flags_delivered");
    expect(r.changes).not.toEqual({});
    const nextFlags = typeof r.changes.flags === "function" ? r.changes.flags(ok.flags) : r.changes.flags;
    expect(nextFlags).toContain("paoma_caidan_flags_delivered");
  });

  it("梅朵 s3：带健蹄料回梅朵跟前复命——推进置 paoma_prep_meiduo_done", () => {
    const ok = mkState("paoma_prep_meiduo", 2, [{ name: "黑豆健蹄料" }], [{ name: "梅朵" }]);
    const r = forceAdvanceQuest(ok, meiduo, "paoma_prep_meiduo_done");
    expect(r.changes).not.toEqual({});
    const nextFlags = typeof r.changes.flags === "function" ? r.changes.flags(ok.flags) : r.changes.flags;
    expect(nextFlags).toContain("paoma_prep_meiduo_done");
  });

  it("梅朵按 ID 匹配：giverId 是 resident_meiduo 不是按名", () => {
    expect(meiduo.giverId).toBe("resident_meiduo");
    expect(caidan.giverId).toBe("resident_caidan");
  });
});

describe("一次性完成制（C-7）", () => {
  it("完结后再塞 flag 不再落账", () => {
    const state = {
      questProgress: { paoma_prep_caidan: { status: "completed", currentStageIndex: 3 } },
      inv: [{ name: "摊位假账条" }], flags: ["paoma_prep_caidan_done"], char: {},
      room: { name: "鱼定村", npcs: [{ name: "才旦" }] }, innerRoomName: null, varTree: {},
    };
    expect(forceAdvanceQuest(state, caidan, "paoma_prep_caidan_done").changes).toEqual({});
  });
});

describe("梅朵加成真接跑马结算（首段胜率 +10）", () => {
  const special = { 身法: 5, 体魄: 5, 气运: 5, 智谋: 5 };
  // steady 首段 DC4：体魄5 → rate 55；+10 后 65。rng 恒 0.6：无加成 60>=55 败、有加成 60<65 成。
  const fixed = () => 0.6;

  it("同 rng 下：无加成首段败、有加成首段成，其余两段不变", () => {
    const without = resolveHorseRace({ special, rng: fixed, meiduoPrepDone: false });
    const withBonus = resolveHorseRace({ special, rng: fixed, meiduoPrepDone: true });
    expect(without.segments[0].ok).toBe(false);
    expect(withBonus.segments[0].ok).toBe(true);
    expect(without.segments[1].ok).toBe(withBonus.segments[1].ok);
    expect(without.segments[2].ok).toBe(withBonus.segments[2].ok);
    expect(withBonus.finalScore).toBeGreaterThan(without.finalScore);
  });

  it("骰子稳定：同一 monthIndex 重裁结果一致", () => {
    const a = resolveHorseRace({ special, rng: seededRand(0, "paomaRace|1") });
    const b = resolveHorseRace({ special, rng: seededRand(0, "paomaRace|1") });
    expect(a.finalScore).toBe(b.finalScore);
    expect(a.segments.map((s) => s.ok)).toEqual(b.segments.map((s) => s.ok));
  });

  it("enterContest 正日参赛：同日重裁分数一致；严格大于卫冕 78 才算赢", () => {
    const day = 29; // time 落第 30 天正日
    const state = {
      time: day * 24 + 8,
      char: { name: "主角", special: { 身法: 9, 体魄: 9, 气运: 9, 智谋: 9 }, money: 100 },
      inv: [], flags: [], varTree: {}, questProgress: {}, skills: [],
      room: { name: "后山平台", npcs: [] }, innerRoomName: "跑马场",
    };
    const r1 = settleEnterContest(state, "saima");
    const r2 = settleEnterContest(state, "saima");
    expect(r1.logs[0].text).toBe(r2.logs[0].text); // 种子化：重裁不变
    const m = r1.logs[0].text.match(/你拿了 (\d+) 分/);
    expect(m).not.toBeNull();
    const flags = typeof r1.changes.flags === "function" ? r1.changes.flags(state.flags) : r1.changes.flags;
    expect(flags).toContain(contestFlag("saima", "enter", day));
  });
});

describe("Review 回归（#763 三条实证）", () => {
  it("R1 相位门同源：questAdvanceCandidates  idle/正日不出首段候选，prep 出", async () => {
    const { questAdvanceCandidates } = await import("../../domain/rules/quests/questAdvanceCandidates.js");
    // collect 段候选需采集物已在手（引擎既有闸）——持物站在发布人跟前测相位门。
    const base = {
      questProgress: {}, flags: [], varTree: {}, char: {},
      room: { name: "鱼定村", npcs: [{ name: "才旦" }] }, inv: [{ name: "筹备彩旗包" }],
      innerRoomName: null,
    };
    expect(questAdvanceCandidates({ ...base, time: t(25, 10) }).some((c) => c.questId === "paoma_prep_caidan" || c.quest?.id === "paoma_prep_caidan" || JSON.stringify(c).includes("paoma_prep_caidan"))).toBe(true);
    expect(questAdvanceCandidates({ ...base, time: t(10, 10) }).some((c) => JSON.stringify(c).includes("paoma_prep_caidan"))).toBe(false);
    expect(questAdvanceCandidates({ ...base, time: t(30, 10) }).some((c) => JSON.stringify(c).includes("paoma_prep_caidan"))).toBe(false);
  });

  it("R2 零属性不吃兜底 5：身法/体魄 0 气运 8 不再躺赢", async () => {
    const zeroSpecial = { 身法: 0, 体魄: 0, 气运: 8, 智谋: 0 };
    // 基础分：0*4+0*2.5+8*1.5=12；三段全成最多 +34 = 46，断不可能 >78。
    const r = resolveHorseRace({ special: zeroSpecial, rng: () => 0.01 });
    expect(r.finalScore).toBeLessThanOrEqual(46);
    expect(r.won).toBe(false);
    // 缺失维度仍补 5：空 special 基础分 20+12.5+7.5=40 起。
    const missing = resolveHorseRace({ special: {}, rng: () => 0.01 });
    expect(missing.finalScore).toBeGreaterThan(r.finalScore);
  });

  it("R3 边界容差：筹备最后 1 小时交互、时钟翻过子夜重裁仍认 prep 接单", () => {
    // 第 29 天 23 时 = t(29,23)，+1h 后第 30 天 0 时已 active。
    const after = t(29, 23) + 1;
    expect(isQuestGateOpen(caidan, {}, [], {}, after)).toBe(true);  // time-1 在 prep
    expect(isQuestGateOpen(caidan, {}, [], {}, after + 1)).toBe(false); // 再往后真进 active 不容
  });
});
