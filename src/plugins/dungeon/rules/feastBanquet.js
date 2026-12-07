// FEAST-3 盛事掌勺线 · 三巡计分（设计稿 §6.1 掌勺列「主战场：三巡连出」+ §8 同桌口味）。
// 全部确定性纯函数，零 AI、零 UI。硬口径：
//   · 三巡只认玩家本巡在该据点灶上真做出的菜（灶艺流水 seq 单调账），没做菜不计巡；
//   · 同桌每位宾客逐人判定（deriveCulinaryProfile），禁忌误触逐人记负账；
//   · 巡账单调推进（mark 只增），FIFO 挤位不改号——满额流水不会软锁（SU-TANG-1 同口径）。
import { deriveCulinaryProfile, scoreDishForDiner } from "../../../domain/rules/kitchen/culinaryProfile.js";

export const BANQUET_ROUNDS = 3;        // 三巡
export const DISHES_PER_ROUND = 3;      // 每巡至多连出三道（三巡九道）
export const OFFEND_ETIQUETTE_COST = 5; // 每名犯忌宾客扣礼数

// 掌勺有戏的仪程（开席/宴客阶段的灶上活）——当前阶段含其一即可开巡
const BANQUET_RITES = new Set(["三巡", "头菜", "寿面", "红蛋席"]);

export const banquetOf = (feast) => {
  const raw = feast?.banquet || {};
  return {
    round: Math.max(0, Math.min(BANQUET_ROUNDS, Number(raw.round) || 0)),
    mark: Number.isFinite(raw.mark) ? raw.mark : (feast?.cast?.dishSeqMark ?? 0),
    history: Array.isArray(raw.history) ? raw.history : [],
  };
};

// 席面是否开着：进入含灶上仪程的阶段后直至散席都可上巡——
// 拜师宴开席只 2 时辰，三巡摆不完；设计稿回门列本就有「回门小灶精菜」，
// 席面延续到后续阶段不违反真实耗时（每巡 time+1 照扣）（Review 0002 修）。
export function banquetStageActive(config, feast) {
  const stages = config?.floors || [];
  const firstCookStage = stages.findIndex((f) => (f.rites || []).some((r) => BANQUET_RITES.has(r)));
  if (firstCookStage < 0) return false;
  return (feast?.clock?.stageIndex ?? 0) >= firstCookStage;
}

// 本巡待上的菜：seq 晚于本巡 mark、本据点灶上真做，至多 DISHES_PER_ROUND 道（先做的先上）。
export function roundDishes(dishes, mark, district) {
  return (Array.isArray(dishes) ? dishes : [])
    .filter((d) => d && Number.isFinite(d.seq) && d.seq > mark && d.district === district)
    .sort((a, b) => a.seq - b.seq)
    .slice(0, DISHES_PER_ROUND);
}

/**
 * 一巡计分（纯函数）：dishes 本巡菜（≤3），diners [{name, npc}] 同桌真实人物。
 * 逐人逐菜判定；返回 {
 *   perDiner: [{name, dishScores:[{seq,score,hits,violations,offended}], avg, offended}],
 *   roundAvg, offendedNames, meterDelta
 * }——meterDelta 作用在第二位计量条（味道口碑），礼数扣罚由调用方按 offendedNames 计。
 */
export function scoreBanquetRound(dishes, diners) {
  const perDiner = (diners || []).map(({ name, npc, extraTaboos }) => {
    const base = deriveCulinaryProfile(npc || { name });
    const extras = (extraTaboos || []).filter((x) => !(base.taboos || []).includes(x));
    const profile = extras.length ? { ...base, taboos: [...(base.taboos || []), ...extras] } : base;
    const dishScores = (dishes || []).map((d) => ({ seq: d.seq, name: d.name || "无名菜", ...scoreDishForDiner(d, profile) }));
    const total = dishScores.reduce((s, x) => s + x.score, 0);
    const avg = dishScores.length ? total / dishScores.length : 0;
    return { name, dishScores, avg, offended: dishScores.some((x) => x.offended) };
  });
  const roundAvg = perDiner.length ? perDiner.reduce((s, d) => s + d.avg, 0) / perDiner.length : 0;
  const offendedNames = perDiner.filter((d) => d.offended).map((d) => d.name);
  // 以 50 分为席面基准线，每 5 分一档进退，上限 +20 / 下限 -10（确定性，无骰子）
  const meterDelta = Math.max(-10, Math.min(20, Math.round((roundAvg - 50) / 5)));
  return { perDiner, roundAvg, offendedNames, meterDelta };
}

/**
 * 推进一巡账（纯函数）：输入 feast 实例与本轮计分结果，输出新 banquet 子树。
 * mark 推进到本巡吃掉的最大 seq——旧菜永不再算，FIFO 挤位不软锁。
 */
export function advanceBanquet(feast, { dishes, result }) {
  const b = banquetOf(feast);
  const maxSeq = (dishes || []).reduce((m, d) => Math.max(m, d.seq || 0), b.mark);
  return {
    round: Math.min(BANQUET_ROUNDS, b.round + 1),
    mark: maxSeq,
    history: [...b.history, {
      round: b.round + 1,
      dishSeqs: (dishes || []).map((d) => d.seq),
      roundAvg: Math.round((result?.roundAvg ?? 0) * 10) / 10,
      offended: result?.offendedNames || [],
    }].slice(-BANQUET_ROUNDS),
  };
}
