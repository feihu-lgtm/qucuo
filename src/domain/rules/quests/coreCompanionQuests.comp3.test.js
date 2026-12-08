import { describe, expect, it } from "vitest";
import {
  CORE_COMPANION_QUESTS,
  completeCompanionQuest,
  evaluateCompanionQuestEligibility,
  resolveCompanionQuestBranch,
  validateCompanionQuests,
} from "./coreCompanionQuests.js";
import { computeActivePerkModifiers } from "../character/perks.js";
import { adjustTrust } from "../companion/coreCompanions.js";
import { setActiveCompanion, unlockImportedCompanion, unlockSuTang } from "../companion/companion.js";

describe("COMP-3 十二核心随从个人支线验收守卫", () => {
  it("12 条多幕支线全量自检通过，每条均正确映射核心随从与 A/B 觉醒 Perk", () => {
    expect(CORE_COMPANION_QUESTS).toHaveLength(12);
    expect(validateCompanionQuests()).toEqual([]);
  });

  it("龙汐月《银冠余烬》：完整区分保冠线与 quest_wx5_centipede 失冠线，并校验 quest_wx5_end 互斥", () => {
    let cs = unlockImportedCompanion({}, { name: "龙汐月", levelCap: 4 });
    cs = adjustTrust(cs, "龙汐月", 60);

    const eligible = evaluateCompanionQuestEligibility("comp_quest_longxiyue", {
      companionState: cs,
      questProgress: { wuxianjiao_5_yingguandingtan: { status: "completed" } },
      flags: { quest_wx5_centipede: true, quest_wx5_end: true },
    });
    expect(eligible.eligible).toBe(true);

    const lostBranch = resolveCompanionQuestBranch("comp_quest_longxiyue", {
      flags: { quest_wx5_centipede: true },
    });
    expect(lostBranch).toMatchObject({
      branchId: "lost_crown_centipede",
      startLocation: "雾隐寨外荒庙",
      antagonist: "麻九娘",
    });

    const settledB = completeCompanionQuest("comp_quest_longxiyue", "B", {
      flags: { quest_wx5_centipede: true, quest_wx5_end: true },
    });
    expect(settledB.awakenedPerkId).toBe("cp_longxiyue_b");
    expect(settledB.flags.wuxianjiao_crown_reclaimed).toBe(true);
    expect(settledB.flags.quest_wx5_end).toBeUndefined();

    const keptBranch = resolveCompanionQuestBranch("comp_quest_longxiyue", {
      flags: { quest_wx5_crown: true },
    });
    expect(keptBranch.branchId).toBe("kept_crown_orthodox");
  });

  it("巴桑《走廊之后的黑风旗》：必须等 langqu_corridor resolved，响应全部四解法且只读不篡改 hub", () => {
    let cs = unlockImportedCompanion({}, { name: "巴桑", levelCap: 4 });
    cs = adjustTrust(cs, "巴桑", 60);

    const blocked = evaluateCompanionQuestEligibility("comp_quest_basang", {
      companionState: cs,
      hubs: { langqu_corridor: { status: "friction" } },
    });
    expect(blocked.eligible).toBe(false);

    for (const [resolution, expectedBranch] of [
      ["side_tusi_toll", "corridor_tusi_toll_backlash"],
      ["side_langqu_outlaw", "corridor_outlaw_aftermath"],
      ["side_kangba_guild", "corridor_trade_order"],
      ["ws_langqu_brokered", "corridor_trade_order"],
    ]) {
      const state = {
        companionState: cs,
        hubs: { langqu_corridor: { status: "resolved", resolution } },
      };
      expect(evaluateCompanionQuestEligibility("comp_quest_basang", state).eligible).toBe(true);
      expect(resolveCompanionQuestBranch("comp_quest_basang", state).branchId).toBe(expectedBranch);
    }

    const originalHub = { langqu_corridor: { status: "resolved", resolution: "side_kangba_guild" } };
    const settledA = completeCompanionQuest("comp_quest_basang", "A", { hubs: originalHub, flags: {} });
    expect(settledA.hubs.langqu_corridor).toEqual(originalHub.langqu_corridor);
    expect(settledA.awakenedPerkId).toBe("cp_basang_a");
  });

  it("梅朵《狼曲之约与马帮鞭》：前置 tusi-line-1 & yudingtusi-1b，覆盖强硬派冷战与加入康巴马帮", () => {
    let cs = unlockImportedCompanion({}, { name: "梅朵", levelCap: 3 });
    cs = adjustTrust(cs, "梅朵", 60);

    const ok = evaluateCompanionQuestEligibility("comp_quest_meiduo", {
      companionState: cs,
      questProgress: { "tusi-line-1": { status: "completed" }, "yudingtusi-1b": { status: "completed" } },
    });
    expect(ok.eligible).toBe(true);

    const coldWar = resolveCompanionQuestBranch("comp_quest_meiduo", {
      flags: { yudingtusi_hardline: true, tusiline_meiduo_wolf_plan: true },
    });
    expect(coldWar).toMatchObject({
      branchId: "yudingtusi_hardline_coldwar",
      hasColdWarIntro: true,
      authorityCaravan: "康巴马帮",
    });

    const settledA = completeCompanionQuest("comp_quest_meiduo", "A", { flags: {} });
    expect(settledA.flags.meiduo_kangba_guest_envoy).toBe(true);
  });

  it("苏唐支线拦阻 quest_sutang1_ignore，且 A/B 觉醒旗标与 COMP-2 Perk 引擎联动生效", () => {
    let cs = unlockSuTang({});
    cs = setActiveCompanion(cs, "suTang");
    cs = adjustTrust(cs, "suTang", 40);

    const blocked = evaluateCompanionQuestEligibility("comp_quest_sutang", {
      companionState: cs,
      questProgress: { sutang_1_xibian: { status: "completed" }, sutang_2_chagang: { status: "completed" } },
      flags: { rumor_sutang_joined: true, quest_sutang1_ignore: true },
    });
    expect(blocked.eligible).toBe(false);

    const settledA = completeCompanionQuest("comp_quest_sutang", "A", { flags: { rumor_sutang_joined: true } });
    const mod = computeActivePerkModifiers({ companionState: cs, flags: settledA.flags });
    expect(mod.activePerkIds).toContain("cp_sutang_base");
    expect(mod.activePerkIds).toContain("cp_sutang_a");
    expect(mod.modifiers.favorGiftReturnMul).toBe(0.25);
  });
});
