// 节庆（WO-26M）：局势影响人流与赌注。
// 纯函数：输入透镜，输出赌注上限/盘口倍率/人潮说明。无局势时一切与改前完全一致。
// 人流类局势（香客盈门/转山客潮）抬看客、盘口跟着热；茶马云集商贾云集，庄家敢收大注。

// 人流类局势卡 id → 赌注上限倍率与盘口热度贡献。
const CROWD_SITS = Object.freeze({
  sit_pilgrim_flow: { betCapMult: 1.25, crowdHeat: 0.1 },   // 香客盈门（核心包）
  sit_pilgrim_crowded: { betCapMult: 1.25, crowdHeat: 0.1 }, // 转山客潮（雪山包）
  sit_tea_horse_fair: { betCapMult: 1.5, crowdHeat: 0.1 },   // 茶马云集（核心包）
});
const BET_CAP_MULT_MAX = 2;   // 局势再热，注上至多翻一倍
const ODDS_MULT_MAX = 1.2;    // 盘口热度至多两成

export const FESTIVAL_BASE_BET_CAP = 50;

/** 当前生效的人流类局势卡（透镜 situations 子集）。 */
export function festivalCrowdSits(lens) {
  return (lens?.situations || []).filter((s) => CROWD_SITS[s.id]);
}

/** 下注上限（整数两）：无人流局势时恒为 50（与改前一致）。 */
export function festivalBetCap(lens) {
  const sits = festivalCrowdSits(lens);
  if (!sits.length) return FESTIVAL_BASE_BET_CAP;
  const mult = Math.min(BET_CAP_MULT_MAX, sits.reduce((m, s) => m * CROWD_SITS[s.id].betCapMult, 1));
  return Math.round(FESTIVAL_BASE_BET_CAP * mult);
}

/** 盘口赔率倍率：人越多盘口越热，无局势恒 1（赔付与改前一致）。 */
export function festivalOddsMult(lens) {
  const sits = festivalCrowdSits(lens);
  if (!sits.length) return 1;
  return Math.min(ODDS_MULT_MAX, 1 + sits.reduce((sum, s) => sum + CROWD_SITS[s.id].crowdHeat, 0));
}

/** 会场顶部一句说明；无局势空串不渲染。 */
export function festivalNote(lens) {
  const sits = festivalCrowdSits(lens);
  if (!sits.length) return "";
  const labels = [...new Set(sits.map((s) => s.label))].join("、");
  return `${labels}——四乡人潮簇拥会场，看客比往年多，庄家的盘口也敢开大（注上至${festivalBetCap(lens)}两）。`;
}
