// PAOMA-5c 跑马会首后台：通用 8 维（FEAST-4 organizerBackend 原样复用）+ 跑马专属 3 维（赛程/裁判/会期招商）。
// domain 纯函数零 AI：配置校验、造价、开张偏移、安保折算全确定性；后台只由玩家本人主动设定，世界规则不代配。
// 账落 varTree.世界.盛事.paomaFair_<届>（ai:false），无 status 字段——不进 feastCap/红白事遍历。
import {
  SECURITY_TIERS,
  SPEC_TIERS,
  VENDOR_OFFERS,
  organizerCostOf,
  validateOrganizerConfig,
} from "./organizerBackend.js";

export const PAOMA_DIMS = Object.freeze(["赛程", "裁判", "会期招商"]);
// 赛程可选项目：与 FESTIVAL_CONTESTS 键一一对应（地宫插件不直连赛事数据，测试锁同步）。
export const PAOMA_CONTEST_IDS = Object.freeze(["saima", "shejian", "wubi", "shicai", "shuaijiao", "douchu", "duige", "doujiu"]);

// 赛程：项目越多人气越旺，开支与乱子同步上涨（超 SCHEDULE_BASE 项起每项压低安保 suppress）。
export const SCHEDULE_MIN = 3;
export const SCHEDULE_BASE = 4;
export const SCHEDULE_COST_PER = 15;
export const SCHEDULE_HYPE_PER = 2;
export const SCHEDULE_SUPPRESS_STEP = 0.05;

// 裁判：真实名册人物，公正度/易受贿只作确定性偏移；聘金固定（玩家不可填）。
export const PAOMA_JUDGES = Object.freeze({
  洛桑平措: Object.freeze({ fairness: 85, fee: 30 }),
  孙文墨: Object.freeze({ fairness: 60, fee: 15, bribable: true }),
  余味: Object.freeze({ fairness: 98, fee: 50 }),
  驯马老汉: Object.freeze({ fairness: 80, fee: 10 }),
});
export const JUDGE_FAIRNESS_PIVOT = 70;
export const BRIBABLE_ORDER_PENALTY = 3;

export const PAOMA_VENDOR_OFFERS = Object.freeze({
  夜市炭烤摊: Object.freeze({ basePrice: 20, slots: 6 }),
  观赛包厢: Object.freeze({ basePrice: 40, slots: 4 }),
  赛事冠名: Object.freeze({ basePrice: 120, slots: 1 }),
  彩头赞助: Object.freeze({ basePrice: 60, slots: 2 }),
});
export const PAOMA_VENDOR_CATALOG = Object.freeze({ ...VENDOR_OFFERS, ...PAOMA_VENDOR_OFFERS });

export const PAOMA_HOST = "桑杰朵杰"; // 主家默认鱼定土司府
export const PAOMA_BUYER_DISTRICTS = Object.freeze(["后山平台", "鱼定土司", "天都镇"]);
export const paomaFairEventId = (monthIndex) => `paomaFair_${monthIndex}`;

const MONEY_FIELDS = ["聘金", "彩头金额", "主家拨银"];

export function validatePaomaOrganizerConfig(config, { judgeAvailable = () => true } = {}) {
  const errors = validateOrganizerConfig(config);
  if (!config || typeof config !== "object") return errors;
  for (const dim of PAOMA_DIMS) if (!(dim in config)) errors.push(`缺少维度：${dim}`);
  for (const f of MONEY_FIELDS) if (f in config) errors.push(`${f}非玩家输入——按确定性表推导`);
  const schedule = config.赛程;
  if (!Array.isArray(schedule) || schedule.some((c) => typeof c !== "string")) errors.push("赛程须为项目名数组");
  else {
    if (schedule.some((c) => !PAOMA_CONTEST_IDS.includes(c))) errors.push("赛程含非法项目");
    if (new Set(schedule).size !== schedule.length) errors.push("赛程项目重复");
    if (schedule.length < SCHEDULE_MIN) errors.push(`赛程至少开${SCHEDULE_MIN}项`);
  }
  if (typeof config.裁判 !== "string" || !PAOMA_JUDGES[config.裁判] || !judgeAvailable(config.裁判)) errors.push("裁判不可聘");
  if (!Array.isArray(config.会期招商)) errors.push("会期招商须为数组");
  else for (const offer of config.会期招商) {
    const def = PAOMA_VENDOR_OFFERS[offer?.kind];
    if (!def) errors.push(`会期招商类型非法:${offer?.kind}`);
    else if (!(Number.isFinite(offer.price) && offer.price >= def.basePrice)) errors.push(`${offer.kind}报价低于底价`);
  }
  return errors;
}

const scheduleCount = (config) => (Array.isArray(config?.赛程) ? config.赛程.length : 0);

/** 硬开支：通用 8 维造价 + 赛程每项开支（聘金另由玩家腰包直付，不进预算池）。 */
export const paomaOrganizerCost = (config) => organizerCostOf(config) + scheduleCount(config) * SCHEDULE_COST_PER;
export const judgeFeeOf = (name) => PAOMA_JUDGES[name]?.fee ?? 0;

/** 开张偏移（一次性）：规格排场+赛程项目拉人气；裁判公正度定秩序，易受贿再扣。 */
export function paomaOpeningShift(config) {
  const spec = SPEC_TIERS[config?.规格];
  const judge = PAOMA_JUDGES[config?.裁判];
  const hype = (spec ? spec.prestige * 2 : 0) + scheduleCount(config) * SCHEDULE_HYPE_PER;
  const order = judge
    ? Math.round((judge.fairness - JUDGE_FAIRNESS_PIVOT) / 5) - (judge.bribable ? BRIBABLE_ORDER_PENALTY : 0)
    : 0;
  return { 人气: hype, 秩序: order };
}

/** 子夜权重用安保：安保档 suppress 再按赛程超额项目折减（鸿门撤空不变）。缺省视同无安保。 */
export function paomaSecurityOf(config) {
  const tier = SECURITY_TIERS[config?.安保] || SECURITY_TIERS.无;
  const extra = Math.max(0, scheduleCount(config) - SCHEDULE_BASE) * SCHEDULE_SUPPRESS_STEP;
  if (!extra || tier.hongmen) return tier;
  return { ...tier, suppress: Math.max(0, Math.round((tier.suppress - extra) * 100) / 100) };
}
