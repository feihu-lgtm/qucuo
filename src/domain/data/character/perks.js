// COMP-2 特质（Perk）全量数据注册表
// 三层架构：24 主角成长 Perk（6 分支，常驻 8 槽）+ 36 随从专属 Perk（12 基础 + 24 觉醒）+ 6 组双人羁绊协同 Perk
// 严格守卫：所有修饰键必须属于既有数值与 LEGAL_STATUS_SLOTS，绝不引入非法战斗机制；严守潜能日上限 15 与分号日上限 120。

export const MAX_EQUIPPED_PERKS = 8;
export const DAILY_POTENTIAL_CAP = 15;
export const BRANCH_DAILY_PROFIT_CAP = 120;
export const LEGAL_STATUS_SLOTS = Object.freeze(["气乱", "麻穴", "淬毒", "昏厥点"]);

// 合法修饰键白名单（仅读写既有字段与合法状态槽位）
export const LEGAL_PERK_EFFECT_KEYS = Object.freeze([
  // 交涉与声誉（具体公式倍率由全域交涉系统合并消费）
  "negotiationBonus",
  "charmCheckBonus",
  "factionRepGainMul",
  "chivalryRepGainMul",
  "rumorIntelSuccessBonus",
  "giftFavorBonus",
  "favorGiftReturnMul",
  // 战斗（仅挂既有原型与状态槽）
  "hardAttackMul",
  "exploitAttackMul",
  "exploitVsConfusedMul",
  "counterAttackMul",
  "chargedNextAttackBonus",
  "openingChargeBonus",
  "healRestoreMul",
  "poisonDamageMul",
  "sealOrChargeEnergySave",
  "relayBonusHpRatio",
  "waveHealRatio",
  "proxyLevelCapBonus",
  "reserveFollowerWaigongMul",
  "resist_气乱",
  "resist_麻穴",
  "resist_淬毒",
  "resist_昏厥点",
  // 灶艺与战前餐
  "dualCookChannel",
  "sweetWineQualityBonus",
  "cookScoreFloorBonus",
  "preMealDurationBonus",
  "preMealHpRestoreBonus",
  "poisonDishPenaltyMul",
  "revealDinerWish",
  "detectBanquetPoison",
  // 商贸与经营（受分号 120 两日上限硬顶约束）
  "shopPriceMul",
  "rareRefreshRateBonus",
  "branchTrafficMul",
  "branchConversionMul",
  "branchDailyProfitMul",
  "copyrightDefaultZero",
  "ingredientFreshDaysBonus",
  "escortRewardMul",
  "bountyRewardMul",
  "branchRiskResolveBonus",
  // 暗流、偷窃与大世界探索
  "outlawAmbushWeightMul",
  "eventDisruptWeightMul",
  "stealAndLockSuccessBonus",
  "stealRareDropWeightBonus",
  "stealExposePenaltyMul",
  "gatherRareRateBonus",
  "snowGatherDouble",
  "wildAmbushWarn",
  "beastPeacefulCalm",
  "travelTimeMul",
  "horseRaceStaminaMul",
  "dualMarketAccess",
  "potentialGainBonus",
  // 鉴宝与赌石眼力（供 C10 当铺七维正态鉴定系统消费）
  "appraisalMeanBonus",
  "appraisalSigmaBonus",
  "appraisalTrueEye",
]);

// 24 主角成长 Perk（6 分支 × 4）
export const PLAYER_PERKS = Object.freeze([
  // 1. 交涉舌辩
  { id: "PK-01", name: "见人说人话", branch: "交涉舌辩", unlockHint: "口才成功 5 次", effects: { negotiationBonus: 2 } },
  { id: "PK-02", name: "礼多人不怪", branch: "交涉舌辩", unlockHint: "魅力 ≥ 7", effects: { negotiationBonus: 2, giftFavorBonus: 2 } },
  { id: "PK-03", name: "攻心为上", branch: "交涉舌辩", unlockHint: "智谋 ≥ 7", effects: { negotiationBonus: 3, rumorIntelSuccessBonus: 0.1 } },
  { id: "PK-04", name: "一诺千金", branch: "交涉舌辩", unlockHint: "任一势力声誉达敬重", effects: { negotiationBonus: 3, factionRepGainMul: 0.1 } },
  // 2. 武道杀伐
  { id: "PK-05", name: "沉肩坠肘", branch: "武道杀伐", unlockHint: "根骨 ≥ 7", effects: { hardAttackMul: 0.08 } },
  { id: "PK-06", name: "听风辨势", branch: "武道杀伐", unlockHint: "身法 ≥ 7", effects: { counterAttackMul: 0.08 } },
  { id: "PK-07", name: "乘隙蹈虚", branch: "武道杀伐", unlockHint: "悟性 ≥ 7", effects: { exploitAttackMul: 0.08 } },
  { id: "PK-08", name: "气定神闲", branch: "武道杀伐", unlockHint: "体魄 ≥ 7", effects: { resist_气乱: 0.1, resist_麻穴: 0.1 } },
  // 3. 灶艺食道
  { id: "PK-09", name: "火候入微", branch: "灶艺食道", unlockHint: "厨行 ≥ 二阶", effects: { cookScoreFloorBonus: 3 } },
  { id: "PK-10", name: "食药同源", branch: "灶艺食道", unlockHint: "烹制 10 道药膳", effects: { preMealHpRestoreBonus: 0.05, healRestoreMul: 0.08 } },
  { id: "PK-11", name: "余香绕梁", branch: "灶艺食道", unlockHint: "宴席压轴胜出", effects: { preMealDurationBonus: 5, favorGiftReturnMul: 0.1 } },
  { id: "PK-12", name: "百味识毒", branch: "灶艺食道", unlockHint: "尝百味 ≥ 30 种食材", effects: { resist_淬毒: 0.12, poisonDishPenaltyMul: -0.3 } },
  // 4. 商贸人情
  { id: "PK-13", name: "货比三家", branch: "商贸人情", unlockHint: "商铺累计成交 20 次", effects: { shopPriceMul: -0.05 } },
  { id: "PK-14", name: "人情练达", branch: "商贸人情", unlockHint: "人情账结交 10 人", effects: { favorGiftReturnMul: 0.15, giftFavorBonus: 2 } },
  { id: "PK-15", name: "货殖有道", branch: "商贸人情", unlockHint: "开设至少 1 家分号", effects: { branchConversionMul: 0.06 } },
  { id: "PK-16", name: "契约精神", branch: "商贸人情", unlockHint: "完成 5 笔商道契约", effects: { escortRewardMul: 0.1, bountyRewardMul: 0.1 } },
  // 5. 暗流诡道
  { id: "PK-17", name: "顺手牵羊", branch: "暗流诡道", unlockHint: "偷窃或开锁成功 5 次", effects: { stealAndLockSuccessBonus: 0.1 } },
  { id: "PK-18", name: "市井耳目", branch: "暗流诡道", unlockHint: "黑市打听情报 5 次", effects: { rumorIntelSuccessBonus: 0.12 } },
  { id: "PK-19", name: "避实击虚", branch: "暗流诡道", unlockHint: "压制暗流事件 3 次", effects: { outlawAmbushWeightMul: -0.1, stealExposePenaltyMul: -0.15 } },
  { id: "PK-20", name: "鸿门设局", branch: "暗流诡道", unlockHint: "智谋 ≥ 8 且完成 1 次设局", effects: { openingChargeBonus: 0.3 } },
  // 6. 江湖历练
  { id: "PK-21", name: "老马识途", branch: "江湖历练", unlockHint: "踏足 5 个据点", effects: { travelTimeMul: -0.1 } },
  { id: "PK-22", name: "山野灵觉", branch: "江湖历练", unlockHint: "采山/猎兽 15 次", effects: { gatherRareRateBonus: 0.12, wildAmbushWarn: 1 } },
  { id: "PK-23", name: "触类旁通", branch: "江湖历练", unlockHint: "习得 3 门功法或厨艺", effects: { potentialGainBonus: 2 } },
  { id: "PK-24", name: "千杯不醉", branch: "江湖历练", unlockHint: "饮遍西蜀烈酒", effects: { resist_昏厥点: 0.15, preMealDurationBonus: 4 } },
]);

// 36 随从专属 Perk（12 基础 + 24 觉醒 A/B）
export const COMPANION_PERKS = Object.freeze([
  // 1. 元朵朵
  { id: "cp_duoduo_base", companionId: "adv_yuanduoduo", tier: "base", name: "冤大头的阔气", effects: { shopPriceMul: 0.1, rareRefreshRateBonus: 0.25, giftFavorBonus: 3 } },
  { id: "cp_duoduo_a", companionId: "adv_yuanduoduo", tier: "branchA", name: "歪打正着旺铺", requiresFlag: "comp_quest_yuanduoduo_A", effects: { branchTrafficMul: 0.1 } },
  { id: "cp_duoduo_b", companionId: "adv_yuanduoduo", tier: "branchB", name: "紫檀机括改", requiresFlag: "comp_quest_yuanduoduo_B", effects: { proxyLevelCapBonus: 1 } },
  // 2. 余味
  { id: "cp_yuwei_base", companionId: "adv_yu_wei", tier: "base", name: "品馔毒舌", effects: { detectBanquetPoison: 1, revealDinerWish: 1 } },
  { id: "cp_yuwei_a", companionId: "adv_yu_wei", tier: "branchA", name: "双鱼游雪山", requiresFlag: "comp_quest_yuwei_A", effects: { reserveFollowerWaigongMul: 0.1 } },
  { id: "cp_yuwei_b", companionId: "adv_yu_wei", tier: "branchB", name: "西蜀酒肉仙", requiresFlag: "comp_quest_yuwei_B", effects: { preMealDurationBonus: 10 } },
  // 3. 苏唐
  { id: "cp_sutang_base", companionId: "comp_su_tang", tier: "base", name: "烟火暖场", effects: { dualCookChannel: 1, sweetWineQualityBonus: 10 } },
  { id: "cp_sutang_a", companionId: "comp_su_tang", tier: "branchA", name: "姊妹大掌柜", requiresFlag: "comp_quest_sutang_A", effects: { branchConversionMul: 0.1, favorGiftReturnMul: 0.25 } },
  { id: "cp_sutang_b", companionId: "comp_su_tang", tier: "branchB", name: "溪边独家灶", requiresFlag: "comp_quest_sutang_B", effects: { cookScoreFloorBonus: 5, preMealHpRestoreBonus: 0.05 } },
  // 4. 呼延雪
  { id: "cp_huyanxue_base", companionId: "resident_huyanxue", tier: "base", name: "松纹静气", effects: { resist_气乱: 0.1, factionRepGainMul: 0.15 } },
  { id: "cp_huyanxue_a", companionId: "resident_huyanxue", tier: "branchA", name: "雪山新剑首", requiresFlag: "comp_quest_huyanxue_A", effects: { bountyRewardMul: 0.15, shopPriceMul: -0.1 } },
  { id: "cp_huyanxue_b", companionId: "resident_huyanxue", tier: "branchB", name: "山下松子糖", requiresFlag: "comp_quest_huyanxue_B", effects: { preMealDurationBonus: 8 } },
  // 5. 巴桑
  { id: "cp_basang_base", companionId: "resident_basang", tier: "base", name: "黑风寨规", effects: { outlawAmbushWeightMul: -0.2, shopPriceMul: -0.15 } },
  { id: "cp_basang_a", companionId: "resident_basang", tier: "branchA", name: "走廊护路旗", requiresFlag: "comp_quest_basang_A", effects: { chivalryRepGainMul: 0.15, shopPriceMul: -0.05 } },
  { id: "cp_basang_b", companionId: "resident_basang", tier: "branchB", name: "疤面铁血", requiresFlag: "comp_quest_basang_B", effects: { hardAttackMul: 0.1 } },
  // 6. 梅朵
  { id: "cp_meiduo_base", companionId: "resident_meiduo", tier: "base", name: "茶马旧识", effects: { travelTimeMul: -0.12, horseRaceStaminaMul: -0.15 } },
  { id: "cp_meiduo_a", companionId: "resident_meiduo", tier: "branchA", name: "康巴客卿鞭", requiresFlag: "comp_quest_meiduo_A", effects: { shopPriceMul: -0.15 } },
  { id: "cp_meiduo_b", companionId: "resident_meiduo", tier: "branchB", name: "土司议事印", requiresFlag: "comp_quest_meiduo_B", effects: { factionRepGainMul: 0.2 } },
  // 7. 白栖雪
  { id: "cp_baiqixue_base", companionId: "snowLeopard", tier: "base", name: "雪线灵觉", effects: { gatherRareRateBonus: 0.2, wildAmbushWarn: 1 } },
  { id: "cp_baiqixue_a", companionId: "snowLeopard", tier: "branchA", name: "松石随行", requiresFlag: "comp_quest_baiqixue_A", effects: { chargedNextAttackBonus: 0.1 } },
  { id: "cp_baiqixue_b", companionId: "snowLeopard", tier: "branchB", name: "雪巅灵主", requiresFlag: "comp_quest_baiqixue_B", effects: { snowGatherDouble: 1, beastPeacefulCalm: 1 } },
  // 8. 笑敖
  { id: "cp_xiaoao_base", companionId: "adv_grok_niang", tier: "base", name: "乐子人黑料", effects: { rumorIntelSuccessBonus: 0.2 } },
  { id: "cp_xiaoao_a", companionId: "adv_grok_niang", tier: "branchA", name: "欢喜清风令", requiresFlag: "comp_quest_xiaoao_A", effects: { factionRepGainMul: 0.15, charmCheckBonus: 0.15 } },
  { id: "cp_xiaoao_b", companionId: "adv_grok_niang", tier: "branchB", name: "焚风黑犬行", requiresFlag: "comp_quest_xiaoao_B", effects: { exploitVsConfusedMul: 0.12 } },
  // 9. 龙汐月
  { id: "cp_longxiyue_base", companionId: "resident_longxiyue", tier: "base", name: "五灵避毒", effects: { resist_淬毒: 0.15, poisonDishPenaltyMul: -0.5 } },
  { id: "cp_longxiyue_a", companionId: "resident_longxiyue", tier: "branchA", name: "仁心药蛊", requiresFlag: "comp_quest_longxiyue_A", effects: { healRestoreMul: 0.15, preMealDurationBonus: 8 } },
  { id: "cp_longxiyue_b", companionId: "resident_longxiyue", tier: "branchB", name: "赤羽复仇蛊", requiresFlag: "comp_quest_longxiyue_B", effects: { poisonDamageMul: 0.15 } },
  // 10. 陈狐飞
  { id: "cp_chenhufei_base", companionId: "adv_chen_hufei", tier: "base", name: "长风旧交", effects: { escortRewardMul: 0.15, eventDisruptWeightMul: -0.15 } },
  { id: "cp_chenhufei_a", companionId: "adv_chen_hufei", tier: "branchA", name: "长风总镖旗", requiresFlag: "comp_quest_chenhufei_A", effects: { branchRiskResolveBonus: 0.2 } },
  { id: "cp_chenhufei_b", companionId: "adv_chen_hufei", tier: "branchB", name: "霜叶自在刀", requiresFlag: "comp_quest_chenhufei_B", effects: { hardAttackMul: 0.08, counterAttackMul: 0.08 } },
  // 11. 福贵
  { id: "cp_fugui_base", companionId: "adv_fu_gui", tier: "base", name: "百味算盘", effects: { shopPriceMul: -0.1, ingredientFreshDaysBonus: 1 } },
  { id: "cp_fugui_a", companionId: "adv_fu_gui", tier: "branchA", name: "天厨总账房", requiresFlag: "comp_quest_fugui_A", effects: { copyrightDefaultZero: 1, branchDailyProfitMul: 0.1 } },
  { id: "cp_fugui_b", companionId: "adv_fu_gui", tier: "branchB", name: "以食通经脉", requiresFlag: "comp_quest_fugui_B", effects: { healRestoreMul: 0.15, preMealHpRestoreBonus: 0.05 } },
  // 12. 燕绾烟
  { id: "cp_yanwanyan_base", companionId: "adv_yan_wanyan", tier: "base", name: "梁上旧路", effects: { stealAndLockSuccessBonus: 0.15, stealExposePenaltyMul: -0.2 } },
  { id: "cp_yanwanyan_a", companionId: "adv_yan_wanyan", tier: "branchA", name: "灵猫探囊", requiresFlag: "comp_quest_yanwanyan_A", effects: { stealRareDropWeightBonus: 0.2 } },
  { id: "cp_yanwanyan_b", companionId: "adv_yan_wanyan", tier: "branchB", name: "百花洗名", requiresFlag: "comp_quest_yanwanyan_B", effects: { dualMarketAccess: 1, factionRepGainMul: 0.1 } },
]);

// 随从共享觉醒被动 Perk（A/B 线共享解锁，不占基础/互斥觉醒 36 槽计数）
export const COMPANION_SHARED_PERKS = Object.freeze([
  {
    id: "cp_duoduo_true_eye",
    companionId: "adv_yuanduoduo",
    tier: "shared",
    name: "少主真眼",
    requiresFlag: "duoduo_true_heir_awakened",
    requiresAnyFlags: ["comp_quest_yuanduoduo_A", "comp_quest_yuanduoduo_B", "duoduo_true_heir_awakened"],
    effects: { appraisalMeanBonus: 0.85, appraisalSigmaBonus: -0.15, appraisalTrueEye: 1 },
  },
]);

// 6 组双人羁绊协同 Perk（挂 companionBonds.js readBond，一人 active + 一人 reserve 即可触发）
export const SYNERGY_PERKS = Object.freeze([
  {
    id: "syn_duoduo_yuwei",
    name: "冤种与真话",
    pair: ["元朵朵", "余味"],
    minBondScore: 50,
    upgradeBondScore: 80,
    requiresActiveAndReserve: true,
    effects: { rareRefreshRateBonus: 0.15, shopPriceMul: -0.05 },
    upgradedEffects: { rareRefreshRateBonus: 0.25, shopPriceMul: -0.08 },
  },
  {
    id: "syn_basang_meiduo",
    name: "旧疤与新路",
    pair: ["巴桑", "梅朵"],
    minBondScore: 50,
    upgradeBondScore: 80,
    requiresActiveAndReserve: true,
    effects: { factionRepGainMul: 0.2, relayBonusHpRatio: 0.1 },
    upgradedEffects: { factionRepGainMul: 0.28, relayBonusHpRatio: 0.15 },
  },
  {
    id: "syn_sutang_fugui",
    name: "小灶大账房",
    pair: ["苏唐", "福贵"],
    minBondScore: 50,
    upgradeBondScore: 80,
    requiresActiveAndReserve: true,
    effects: { cookScoreFloorBonus: 5, ingredientFreshDaysBonus: 1 },
    upgradedEffects: { cookScoreFloorBonus: 8, ingredientFreshDaysBonus: 2 },
  },
  {
    id: "syn_huyanxue_baiqixue",
    name: "双雪寒锋",
    pair: ["呼延雪", "白栖雪"],
    minBondScore: 50,
    upgradeBondScore: 80,
    requiresActiveAndReserve: true,
    effects: { sealOrChargeEnergySave: 1, gatherRareRateBonus: 0.15 },
    upgradedEffects: { sealOrChargeEnergySave: 1, gatherRareRateBonus: 0.22 },
  },
  {
    id: "syn_xiaoao_yanwanyan",
    name: "双狐戏黑市",
    pair: ["笑敖", "燕绾烟"],
    minBondScore: 50,
    upgradeBondScore: 80,
    requiresActiveAndReserve: true,
    effects: { stealAndLockSuccessBonus: 0.15, rumorIntelSuccessBonus: 0.15, exploitAttackMul: 0.08 },
    upgradedEffects: { stealAndLockSuccessBonus: 0.2, rumorIntelSuccessBonus: 0.2, exploitAttackMul: 0.12 },
  },
  {
    id: "syn_basang_chenhufei",
    name: "黑白老江湖",
    pair: ["巴桑", "陈狐飞"],
    minBondScore: 50,
    upgradeBondScore: 80,
    requiresActiveAndReserve: true,
    effects: { eventDisruptWeightMul: -0.15, waveHealRatio: 0.1 },
    upgradedEffects: { eventDisruptWeightMul: -0.22, waveHealRatio: 0.15 },
  },
]);
