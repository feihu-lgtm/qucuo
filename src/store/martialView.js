// 六维十一路大一统 PR D2：界面读十七功的只读视图（UI 不直导 domain/rules，经此读取）。
// martialV2 关闭或角色还不是 v2 十七功时一律返回 null / 空，界面照旧显示潜能与内外功升级。
import {
  martialV2On, isV2Dims, SCORE_THRESHOLDS, POSTNATAL_KEYS, POSTNATAL_RECIPE, postnatalScore, scoreToSpecial,
} from "../domain/rules/combat/martialScale.js";
import { startMartialDims } from "../domain/rules/combat/martialMigrateV2.js";
import { STAGE_THRESHOLDS } from "../domain/rules/combat/martialPractice.js";
import { proficiencyOf } from "../domain/data/kungfu/martialMapping.js";
import { DIM_KEYS, ART_KEYS } from "../domain/rules/combat/martialDims.js";
import { TIER_NAMES } from "../domain/data/items/tierNames.js";
import { STAGES } from "../utils/mudHelpers.js";

const CN = ["零", "一", "二", "三", "四", "五", "六", "七", "八", "九", "十"];
// 七维档名：三至八档对上人物品阶（檐下灰雀 … 九天鹏举），九、十档只有玩家练得到
export function specialTierLabel(tier) {
  const t = Math.max(0, Math.min(10, Math.round(Number(tier) || 0)));
  const bird = t >= 3 && t <= 8 ? TIER_NAMES.person[t - 3] : t >= 9 ? "宗师" : "";
  return bird ? `${CN[t]}·${bird}` : CN[t];
}
const MAIN_LABEL = { 体魄: "硬功", 根骨: "内功", 身法: "轻功", 悟性: "眼耳软三功均值" };

// 右栏：内外功只读总评 + 十七功明细；关开关或旧档时为 null
export function martialPanelOf(char) {
  const md = char?.martialDims;
  if (!martialV2On() || !isV2Dims(md)) return null;
  return {
    neigong: char.neigong ?? 0,
    waigong: char.waigong ?? 0,
    dims: DIM_KEYS.map((key) => ({ key, value: md.dims[key] })),
    arts: ART_KEYS.map((key) => ({ key, value: md.arts[key] })),
  };
}

// 后天四维悬停卡的构成行与差值行
export function postnatalNoteOf(char, stat) {
  const md = char?.martialDims;
  if (!martialV2On() || !isV2Dims(md) || !POSTNATAL_KEYS.includes(stat)) return null;
  const score = postnatalScore(md, stat);
  const tier = scoreToSpecial(score);
  const main = Math.round(POSTNATAL_RECIPE[stat].main(md.dims));
  const next = SCORE_THRESHOLDS[tier + 1];
  return {
    composition: `由${MAIN_LABEL[stat]}（${main}）占七成、对口外功占三成合成，现为 ${score} 分`,
    gap: next == null ? "已到顶档" : `距升至${specialTierLabel(tier + 1)}（${next}）还差 ${next - score} 点`,
  };
}

// 创角页底栏：按当前投入预览开局基本功与后天四维离四档的差值
// on：创角时玩家选的武学体系（缺省读当前存档的开关）
export function startPreviewOf(special, skills = [], { on = martialV2On() } = {}) {
  if (!on) return null;
  const md = startMartialDims(special, skills);
  const gate = SCORE_THRESHOLDS[4];
  return POSTNATAL_KEYS.map((stat) => {
    const score = postnatalScore(md, stat);
    return { stat, main: MAIN_LABEL[stat], base: Math.round(POSTNATAL_RECIPE[stat].main(md.dims)), tier: scoreToSpecial(score), gap: Math.max(0, gate - score) };
  });
}
export const nextTierLabel = () => `${specialTierLabel(4)}（${SCORE_THRESHOLDS[4]}）`;

// 武学页：境界随出招熟练度自动晋阶，给出熟练度与下一境界门槛（取代潜能突破按钮）
export function skillProficiencyOf(char, skill) {
  const md = char?.martialDims;
  if (!martialV2On() || !isV2Dims(md) || !skill) return null;
  const p = proficiencyOf(md, skill);
  const idx = STAGES.indexOf(skill.stage);
  const nextStage = idx >= 0 && idx < STAGES.length - 1 ? STAGES[idx + 1] : null;
  return { proficiency: p, nextStage, need: nextStage ? STAGE_THRESHOLDS[nextStage] : null };
}

// 武馆参悟门槛（十七功开启后外功门槛读对口单路外功）
export { insightGateOf } from "../domain/rules/combat/insightGate.js";

// 潜能显示名（新版武学体系显示为「历练」）
export { potWord } from "../domain/rules/combat/martialScale.js";

// 十七功悬停说明：怎么练、练了长什么（只说代码里真有的来源与加成；口吻文白而浅）
const ART_HINT = (k) => `拿${k}的招式与人过招便长，切磋得胜长得更多；下厨用上这门手艺也长。${k}越深，这一路武学的境界随之晋阶，出手也越重。`;
const DIM_HINT = Object.freeze({
  内功: "打坐运气、寒榻静修、酒窖里品酒都能长。内功深厚，气血更足，也更扛得住毒伤异状。",
  眼功: "多端详人物、鉴宝赌石、射箭都能长。眼明则看得破虚招，出手更易一击见血，鉴宝也不易走眼。",
  耳功: "听人说话、打坐、听墙角都能长。耳聪则闪得开来招，听墙角也更容易听着要紧话。",
  硬功: "寒榻静修能长。筋骨硬朗，挨打时少受几分伤。",
  软功: "临阵卸劲反手、与人亲近缠绵都能长，越难的花样长得越多。身段柔，更容易借力反击。",
  轻功: "走路穿行、赛马、行窃都能长。身轻则出手抢先。",
});
export function gongHintOf(key) {
  return DIM_HINT[key] || ART_HINT(key);
}
