import { describe, expect, it } from "vitest";
import { CORE_COMPANION_QUESTS as CORE_COMPANION_QUESTS_FOR_TEST } from "../../data/quests/coreCompanionQuests.js";
import { ADVENTURER_POOL_IP } from "../../data/adventurers/adventurersIP.js";
import { CORE_COMPANION_BY_ID } from "../../data/companion/coreCompanions.js";
import {
  COMPANION_SHARED_PERKS,
  computeActivePerkModifiers,
  hasCompanionPerk,
  validateAllPerks,
} from "../character/perks.js";
import { setActiveCompanion, unlockImportedCompanion } from "../companion/companion.js";
import { adjustTrust, resolveEffectiveSevenDims, validateCoreCompanions } from "../companion/coreCompanions.js";
import { intimacyGate, intimacyPromptNote, readBondTier } from "../npc/intimacy.js";
import { companionActFlag, completeCompanionQuest, validateCompanionQuests } from "./coreCompanionQuests.js";
import { answerInvite, invitePool, questInviteReasons, settleInvites } from "../letters/questInvite.js";
import { questAdvanceCandidates } from "./questAdvanceCandidates.js";
import { questFlagRule } from "./rules.js";
import { materializeFacts } from "../effects/materializeFacts.js";
import { companionQuestCardsOf } from "../../../store/companionQuestView.js";
import {
  DUODUO_CG_ID,
  DUODUO_CG_READY_FLAG,
  DUODUO_COMPANION_ID,
  DUODUO_HEIST_EVENT_ID,
  DUODUO_HEIST_METHODS,
  DUODUO_STAGE2_DONE_FLAG,
  DUODUO_STAGE3_DONE_FLAG,
  DUODUO_TRUE_EYE_PERK_ID,
  DUODUO_TRUE_HEIR_FLAG,
  completeDuoduoHeist,
  evaluateDuoduoCgTrigger,
  evaluateDuoduoStage1,
  evaluateDuoduoStage2,
  evaluateDuoduoStage3,
  getDuoduoQuestStageStatus,
  getDuoduoRomanceHintState,
  isDuoduoRomanceScenicRoom,
  readDuoduoHeistMethod,
  settleDuoduoSoulmate,
} from "./duoduoQuestChain.js";

const AGE_WORD_RE = /\d+\s*岁|未成年|少女|萝莉|童颜|幼女/;

function makeDuoduoParty(trustDelta = 0) {
  let cs = unlockImportedCompanion({}, { name: "元朵朵", levelCap: 1 });
  cs = setActiveCompanion(cs, "imported_元朵朵");
  if (trustDelta) cs = adjustTrust(cs, "元朵朵", trustDelta);
  return cs;
}

describe("X7 元朵朵人设重塑与三段个人支线闭环", () => {
  it("人设与特质基线：初始智谋为 3，觉醒后智谋为 7；零违规年龄词且既有 COMP-1/2/3 守卫全绿", () => {
    expect(validateCoreCompanions()).toEqual([]);
    expect(validateAllPerks()).toEqual([]);
    expect(validateCompanionQuests()).toEqual([]);

    const ip = ADVENTURER_POOL_IP.find((a) => a.id === DUODUO_COMPANION_ID);
    const core = CORE_COMPANION_BY_ID[DUODUO_COMPANION_ID];
    expect(ip.personaCore.inner).toContain("真少主");
    expect(ip.personaCore.valuationLens).toContain("文化意义");
    expect(core.sevenDims.智谋).toBe(3);
    expect(resolveEffectiveSevenDims(DUODUO_COMPANION_ID, {}).智谋).toBe(3);
    expect(resolveEffectiveSevenDims(DUODUO_COMPANION_ID, { [DUODUO_TRUE_HEIR_FLAG]: true }).智谋).toBe(7);

    for (const txt of [ip.personality, ip.fullBio, ip.lifeHistory, ip.tradeStyle, ip.hobby, ip.likes]) {
      expect(AGE_WORD_RE.test(txt), txt).toBe(false);
    }
    expect(COMPANION_SHARED_PERKS.some((p) => p.id === DUODUO_TRUE_EYE_PERK_ID)).toBe(true);
  });

  it("第一段《假地契与少主心》：A/B 任一结局均解锁《少主真眼》与真少主态智谋觉醒", () => {
    const csLow = makeDuoduoParty(10); // initial 25 + 10 = 35 < 50
    expect(evaluateDuoduoStage1({
      companionState: csLow,
      favor: { 元朵朵: 55 },
      inventory: [{ name: "伪造地契样本" }],
    }).eligible).toBe(false);

    const cs = makeDuoduoParty(25); // 25 + 25 = 50
    expect(evaluateDuoduoStage1({
      companionState: cs,
      favor: { 元朵朵: 55 },
      inventory: [{ name: "伪造地契样本" }],
    }).eligible).toBe(true);

    for (const choice of ["A", "B"]) {
      const settled = completeCompanionQuest("comp_quest_yuanduoduo", choice, { flags: {} });
      expect(settled.sharedPerkId).toBe(DUODUO_TRUE_EYE_PERK_ID);
      expect(settled.flags[DUODUO_TRUE_HEIR_FLAG]).toBe(true);
      expect(resolveEffectiveSevenDims(DUODUO_COMPANION_ID, settled.flags).智谋).toBe(7);
      expect(hasCompanionPerk(cs, settled.flags, DUODUO_TRUE_EYE_PERK_ID)).toBe(true);

      const { modifiers, activePerkIds } = computeActivePerkModifiers({
        companionState: cs,
        flags: settled.flags,
      });
      expect(activePerkIds).toContain(DUODUO_TRUE_EYE_PERK_ID);
      expect(modifiers.appraisalMeanBonus).toBe(0.85);
      expect(modifiers.appraisalSigmaBonus).toBe(-0.15);
      expect(modifiers.appraisalTrueEye).toBe(1);
    }
  });

  it("第二段《十里红妆·抢婚》：门禁校验与 force/persuade/stealth 三条硬闸写入事件录", () => {
    const cs = makeDuoduoParty(40); // trust 65
    // 未完第一段不可进第二段
    expect(evaluateDuoduoStage2({ companionState: cs, favor: { 元朵朵: 75 }, flags: {} }).eligible).toBe(false);

    const s1 = completeCompanionQuest("comp_quest_yuanduoduo", "A", { flags: {} });
    // 好感不足 70 拦阻
    expect(evaluateDuoduoStage2({ companionState: cs, favor: { 元朵朵: 69 }, flags: s1.flags }).eligible).toBe(false);
    // 达标放行
    expect(evaluateDuoduoStage2({ companionState: cs, favor: { 元朵朵: 70 }, flags: s1.flags }).eligible).toBe(true);

    expect(() => completeDuoduoHeist("invalid_method", { flags: s1.flags })).toThrow();

    for (const method of DUODUO_HEIST_METHODS) {
      const res = completeDuoduoHeist(method, { flags: s1.flags, varTree: {}, district: "锦官城", time: 48 });
      expect(res.flags[DUODUO_STAGE2_DONE_FLAG]).toBe(true);
      expect(readDuoduoHeistMethod(res)).toBe(method);
      expect(res.varTree.世界.事件录).toHaveLength(1);
      expect(res.varTree.世界.事件录[0]).toMatchObject({
        id: DUODUO_HEIST_EVENT_ID,
        heistMethod: method,
        companionId: DUODUO_COMPANION_ID,
      });
      // 幂等覆盖不产生重复事件录
      const res2 = completeDuoduoHeist(method, { flags: res.flags, varTree: res.varTree, time: 50 });
      expect(res2.varTree.世界.事件录).toHaveLength(1);
    }
  });

  it("第三段《雪山瑶池·心心相印》：暗示/心愿、C11 胜景亮灯打旗标与 soulmate 亲密通行权闭环", () => {
    const cs = makeDuoduoParty(60); // trust 85
    const s1 = completeCompanionQuest("comp_quest_yuanduoduo", "B", { flags: {} });
    const s2 = completeDuoduoHeist("stealth", { flags: s1.flags, varTree: {}, time: 72 });

    // 好感不足 85 拦阻
    expect(evaluateDuoduoStage3({
      companionState: cs,
      favor: { 元朵朵: 80 },
      flags: s2.flags,
      varTree: s2.varTree,
    }).eligible).toBe(false);

    const stage3State = {
      companionState: cs,
      favor: { 元朵朵: 88 },
      flags: s2.flags,
      varTree: s2.varTree,
      time: 75,
      eligibleSince: 74,
    };
    expect(evaluateDuoduoStage3(stage3State).eligible).toBe(true);

    // 自然暗示与心愿条目
    const hint = getDuoduoRomanceHintState(stage3State);
    expect(hint.eligible).toBe(true);
    expect(hint.shouldEmitHint).toBe(true);
    expect(hint.wish.id).toBe("wish_duoduo_yaochi");
    expect(hint.hintFact.canonicalScenicId).toBe("雪山派:瑶池暖泉");

    // 胜景识别：普通房间不亮灯，C11 私密胜景亮灯并打 duoduo_cg_yaochi_ready
    expect(isDuoduoRomanceScenicRoom({ name: "村口集市", secludedRomantic: false }, "鱼定村")).toBe(false);
    expect(evaluateDuoduoCgTrigger({ ...stage3State, district: "鱼定村", room: { name: "村口集市" } }).ready).toBe(false);

    const scenicRoom = { name: "瑶池暖泉", secludedRomantic: true, scenicTags: ["温泉", "花林", "雪檐"] };
    const cgTrigger = evaluateDuoduoCgTrigger({ ...stage3State, district: "雪山派", room: scenicRoom });
    expect(cgTrigger.ready).toBe(true);
    expect(cgTrigger.cgId).toBe(DUODUO_CG_ID);
    expect(cgTrigger.flagsPatch).toEqual({ [DUODUO_CG_READY_FLAG]: true });
    expect(cgTrigger.heistMethod).toBe("stealth");

    // 未携带元朵朵时不亮灯
    expect(evaluateDuoduoCgTrigger({
      ...stage3State,
      companionState: {},
      district: "雪山派",
      room: scenicRoom,
    }).ready).toBe(false);

    // CG 结算写入 varTree.世界.定情["adv_yuanduoduo"]
    const settled = settleDuoduoSoulmate({
      ...stage3State,
      flags: { ...s2.flags, ...cgTrigger.flagsPatch },
      district: "雪山派",
      room: scenicRoom,
      time: 80,
    });
    expect(settled.flags[DUODUO_STAGE3_DONE_FLAG]).toBe(true);
    expect(settled.flags[DUODUO_CG_READY_FLAG]).toBeUndefined();
    expect(settled.varTree.世界.定情[DUODUO_COMPANION_ID]).toMatchObject({
      tier: "soulmate",
      label: "心心相印",
      cgId: DUODUO_CG_ID,
      heistMethod: "stealth",
      sceneAt: "雪山派:瑶池暖泉",
      time: 80,
    });

    // 定情后亲密判门最高通行权：好感低于原 threshold(40) 仍直接放行，无需女眷一次卡
    const duoduoNpc = ADVENTURER_POOL_IP.find((a) => a.id === DUODUO_COMPANION_ID);
    expect(readBondTier(duoduoNpc, settled.varTree)).toBe("soulmate");
    const gatePass = intimacyGate(duoduoNpc, 10, { varTree: settled.varTree });
    expect(gatePass).toMatchObject({ unlocked: true, bondTier: "soulmate", reason: "soulmate", forbidden: false });
    expect(intimacyPromptNote(duoduoNpc, 10, { varTree: settled.varTree })).toContain("已定情·心心相印");

    // 既有无 options 调用口径零漂移；forbidden 硬锁仍不被绕过
    expect(intimacyGate(duoduoNpc, 10).unlocked).toBe(false);
    expect(intimacyGate({ id: "tiebo", intimacy: { forbidden: true } }, 100, { bondTier: "soulmate" }).unlocked).toBe(false);

    // 状态快照汇总校验
    const status = getDuoduoQuestStageStatus({
      companionState: cs,
      flags: settled.flags,
      varTree: settled.varTree,
    });
    expect(status).toMatchObject({
      completedStages: 3,
      trueEyeUnlocked: true,
      trueEyeActive: true,
      heistMethod: "stealth",
      soulmate: true,
    });
    expect(status.effectiveSevenDims.智谋).toBe(7);
  });

  it("回归（#997 Review）：从飞鸽邀约赴约起单，经 questAdvanceCandidates → ADVANCE_QUEST → questFlagRule 走通四幕与 A/B 结局并解锁第二段", () => {
    for (const choice of ["A", "B"]) {
      // 1. 元朵朵未随行、持伪造地契样本、好感与信任达标 → 邀约池起信
      let cs = unlockImportedCompanion({}, { name: "元朵朵", levelCap: 1 });
      cs = setActiveCompanion(adjustTrust(cs, "元朵朵", 40), null); // 25 + 40 = 65 且未随行（触发飞鸽邀约）
      const baseVarTree = { 角色: { 元朵朵: { 好感度: 75 } }, 世界: { 来信箱: [], 约会: [], 邀约: {} } };
      let state = {
        time: 24,
        flags: [],
        questProgress: {},
        inv: [{ name: "伪造地契样本" }],
        companionState: cs,
        varTree: baseVarTree,
        char: { money: 100 },
        room: { name: "鱼定村", npcs: [{ name: "元朵朵" }] },
        innerRoomName: null,
      };

      expect(invitePool(state).some((x) => x.questId === "comp_quest_yuanduoduo")).toBe(true);
      const [reason] = questInviteReasons(state);
      expect(reason?.meta?.questId).toBe("comp_quest_yuanduoduo");

      const letter = { letterId: `letter_duoduo_${choice}`, npcName: reason.npcName, turn: state.time, facts: reason.facts, meta: reason.meta };
      state.varTree = { ...state.varTree, 世界: { ...state.varTree.世界, 来信箱: [letter] } };

      const accepted = answerInvite(state, letter.letterId, "accept");
      state.varTree = accepted.changes.varTree(state.varTree);
      if (accepted.changes.inv) state.inv = accepted.changes.inv(state.inv);

      // 2. 赴约见面 → settleInvites 创建第一段活跃任务，任务栏可见第一幕
      state.varTree = {
        ...state.varTree,
        世界: {
          ...state.varTree.世界,
          约会: state.varTree.世界.约会.map((r) => (r.questId === "comp_quest_yuanduoduo" ? { ...r, status: "met" } : r)),
        },
      };
      const settledInvite = settleInvites(state);
      state.varTree = settledInvite.changes.varTree(state.varTree);
      state.questProgress = settledInvite.changes.questProgress(state.questProgress);
      expect(state.questProgress.comp_quest_yuanduoduo?.status).toBe("active");
      expect(companionQuestCardsOf(state.questProgress)[0]).toMatchObject({
        id: "comp_quest_yuanduoduo",
        actIndex: 1,
        actCount: 4,
      });

      // 元朵朵不在场且未随行时，不产出候选
      const absentCands = questAdvanceCandidates({
        ...state,
        room: { name: "鱼定村", npcs: [] },
      });
      expect(absentCands.some((c) => c.questId === "comp_quest_yuanduoduo")).toBe(false);

      // 3. 逐幕推进第 1–3 幕（ADVANCE_QUEST → materializeFacts → questFlagRule）
      for (let actIdx = 0; actIdx < 3; actIdx += 1) {
        const cands = questAdvanceCandidates(state);
        const hit = cands.find((c) => c.questId === "comp_quest_yuanduoduo");
        expect(hit?.flag).toBe(companionActFlag("comp_quest_yuanduoduo", actIdx));
        expect(hit?.isFinalStage).toBe(false);

        const mat = materializeFacts(state, [
          { id: `F_act_${actIdx}`, op: "ADVANCE_QUEST", questId: hit.questId, flag: hit.flag, questTitle: hit.title, witnesses: ["主角"] },
        ]);
        state.flags = mat.changes.flags;

        const ruleOut = questFlagRule.run(state, { getNow: () => 1000 + actIdx });
        expect(ruleOut?.changes?.questProgress).toBeTruthy();
        state.questProgress = ruleOut.changes.questProgress(state.questProgress);
        expect(state.questProgress.comp_quest_yuanduoduo.currentStageIndex).toBe(actIdx + 1);
      }

      // 4. 第 4 幕（收官抉择）：同时给出 A / B 候选；选中后由 questFlagRule 调用 completeCompanionQuest 落账
      const finalCands = questAdvanceCandidates(state).filter((c) => c.questId === "comp_quest_yuanduoduo");
      expect(finalCands.map((c) => c.flag)).toEqual(["comp_quest_yuanduoduo_A", "comp_quest_yuanduoduo_B"]);
      expect(finalCands.every((c) => c.isFinalStage)).toBe(true);

      const pickedCand = finalCands.find((c) => c.flag === `comp_quest_yuanduoduo_${choice}`);
      const matFinal = materializeFacts(state, [
        { id: "F_final", op: "ADVANCE_QUEST", questId: pickedCand.questId, flag: pickedCand.flag, questTitle: pickedCand.title, witnesses: ["主角"] },
      ]);
      state.flags = matFinal.changes.flags;

      const finalRuleOut = questFlagRule.run(state, { getNow: () => 2000 });
      expect(finalRuleOut?.changes?.questProgress).toBeTruthy();
      expect(finalRuleOut?.changes?.flags).toBeTruthy();
      state.questProgress = finalRuleOut.changes.questProgress(state.questProgress);
      state.flags = finalRuleOut.changes.flags(state.flags);

      // 5. 核验任务完成、共享觉醒写回、少主真眼生效、智谋觉醒、以及第二段门禁放行（直接吃数组型 flags）
      expect(state.questProgress.comp_quest_yuanduoduo).toMatchObject({ status: "completed", outcome: choice });
      expect(state.flags).toContain(`comp_quest_yuanduoduo_${choice}`);
      expect(state.flags).toContain(DUODUO_TRUE_HEIR_FLAG);
      expect(resolveEffectiveSevenDims(DUODUO_COMPANION_ID, state.flags).智谋).toBe(7);

      const travelingCs = setActiveCompanion(cs, "imported_元朵朵");
      expect(hasCompanionPerk(travelingCs, state.flags, DUODUO_TRUE_EYE_PERK_ID)).toBe(true);
      expect(computeActivePerkModifiers({ companionState: travelingCs, flags: state.flags }).activePerkIds).toContain(DUODUO_TRUE_EYE_PERK_ID);

      const stage2 = evaluateDuoduoStage2({
        companionState: travelingCs,
        favor: { 元朵朵: 75 },
        flags: state.flags,
      });
      expect(stage2.eligible).toBe(true);
    }
  });
});

describe("复审（Devin Review，PR 997）", () => {
  it("白栖雪留守时赴约，以规范名「雪豹」入场，第一幕候选照样给出", () => {
    const cs = { snowLeopard: { unlocked: true, active: false, label: "雪豹", data: { name: "雪豹" }, stationed: { district: "鱼定村", roomName: "鱼定村" } } };
    const state = {
      time: 48, flags: [], inv: [], char: {}, varTree: {}, companionState: cs,
      questProgress: { comp_quest_baiqixue: { status: "active", currentStageIndex: 0 } },
      room: { name: "鱼定村", npcs: [{ name: "雪豹" }] }, innerRoomName: null,
    };
    expect(questAdvanceCandidates(state).some((c) => c.questId === "comp_quest_baiqixue")).toBe(true);
    expect(questAdvanceCandidates({ ...state, room: { name: "鱼定村", npcs: [] } }).some((c) => c.questId === "comp_quest_baiqixue")).toBe(false);
  });

  it("同一回合两个结局都签下来：两条都不记，支线不结算，下回合还能选", () => {
    const quest = CORE_COMPANION_QUESTS_FOR_TEST.find((q) => q.id === "comp_quest_yuanduoduo");
    const last = quest.acts.length - 1;
    const state = {
      time: 100, inv: [], char: {}, varTree: {}, companionState: {},
      flags: [quest.outcomes.A.flag, quest.outcomes.B.flag],
      questProgress: { comp_quest_yuanduoduo: { status: "active", currentStageIndex: last } },
    };
    const out = questFlagRule.run(state, { getNow: () => 1 });
    const qp = out?.changes?.questProgress ? out.changes.questProgress(state.questProgress) : state.questProgress;
    expect(qp.comp_quest_yuanduoduo.status).toBe("active");
    const flags = out?.changes?.flags ? out.changes.flags(state.flags) : state.flags;
    expect(flags).not.toContain(quest.outcomes.A.flag);
    expect(flags).not.toContain(quest.outcomes.B.flag);
  });
});

