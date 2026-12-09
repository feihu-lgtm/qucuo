import { describe, expect, it } from "vitest";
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
import { completeCompanionQuest, validateCompanionQuests } from "./coreCompanionQuests.js";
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
    expect(core.personaCore.inner).toContain("真少主");
    expect(core.personaCore.valuationLens).toContain("文化意义");
    expect(core.sevenDims.智谋).toBe(3);
    expect(resolveEffectiveSevenDims(DUODUO_COMPANION_ID, {}).智谋).toBe(3);
    expect(resolveEffectiveSevenDims(DUODUO_COMPANION_ID, { [DUODUO_TRUE_HEIR_FLAG]: true }).智谋).toBe(7);

    for (const txt of [core.tradeStyle, core.personaCore.surface, core.personaCore.inner, core.personaCore.valuationLens, ip.personality, ip.fullBio]) {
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
});
