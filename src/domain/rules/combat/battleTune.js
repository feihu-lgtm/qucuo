// BATTLE-3 战斗大修（设计稿《曲措战斗系统大修设计稿（仿宝可梦）》）数值总表的唯一出处。
// 四门（出招·锦囊·易位·抽身）第一期用到的参数先落在这里，破境等后续期次再往下添。
export const BATTLE_TUNE = Object.freeze({
  // 锦囊
  bellyPerUnit: 3, // 每人一场腹余三分
  bellyCost: Object.freeze({ 荤膳: 1, 素膳: 0.5, 羹汤: 0.5, 酒: 0.5, 丹药: 0 }),
  heartFireGain: Object.freeze({ 荤膳: 10, 酒: 15 }), // 心火在第二期接线，这里先记口径
  pillHalfFromDose: 1, // 同名丹药已服 1 颗起（即第 2 颗起）效力减半
  pillNullFromDose: 3, // 已服 3 颗起（即第 4 颗起）无效
  wineQiluanChance: 0.3,
  // 抽身
  withdrawStep: 30, // 每多试一次 +30/256
  lethalSureRatio: 1.2, // 生死相搏必成线：身法 ≥ 对方 × 1.2
  lethalCap: 0.85, // 生死相搏成算上限
  backExposedMul: 1.25, // 抽身未成，对方攻招打在背后空门
  mountBonus: 0.2,
  lowHpPenalty: 0.1, // 自身气血不足四分之一
  lowHpLine: 0.25,
  victimAffectionOnFlee: -5, // 市井恶行里临阵脱逃，受害者好感
  // 破境（第二期）
  heartFireMax: 100,
  heartFirePerHpPct: 1, // 自己每掉气血上限的 1% → +1
  heartFireBlock: 8, // 守招应对成功
  heartFireInterrupt: 6, // 状态招施加成功
  heartFireHit: 3, // 出招命中
  heartFireDuelStart: 20, // 生死相搏或宿敌在场，开局
  nuMuAtkMul: 1.3, // 金刚怒目 外功 +30%
  nuMuShieldRatio: 0.2, // 护体罡气：气血上限 20%
  nuMuDefensePenalty: 1.15, // 守招减伤少一成五 → 守招回合所受伤害 ×1.15
  diMeiEnergyCap: 13, // 菩萨低眉 真气上限 +3
  diMeiRegen: 1, // 每回合多回 1 点真气
  diMeiAtkMul: 0.9, // 外功 −10%
  stillWaterTurns: 3, // 止水
  chenKeMax: 5, // 沉疴至多 5 层
  jingHongMinMul: 1.2, // 惊鸿一式：攻招威力倍率至少 1.2
  jingHongMul: 1.25, // 再乘 1.25
  jingHongEnergyCut: 2, // 真气少耗 2（至少 1）
  npcBreakHpLine: 0.5, // 对手破境：气血低于一半且心火满
  partnerBreakAffection: 80, // 双打里同伴代破境：好感或羁绊到八十
});
