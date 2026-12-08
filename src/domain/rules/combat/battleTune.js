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
});
