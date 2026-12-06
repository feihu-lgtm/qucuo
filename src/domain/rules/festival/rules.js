// 跑马大会·判定规则（纯函数，不写状态）。
import { factionRepOf } from "../economy/factionRep.js";
import { random } from "../../../utils/rng.js";
import {
  FESTIVAL_CONTESTS,
  FESTIVAL_COMPANIONS,
  FESTIVAL_COMPANION_FAVOR,
  MIDNIGHT_EVENTS,
} from "../../data/festival/festivalData.js";
import { isRace4Tactics, resolveRace4 } from "./paomaEvents.js";

// 赛事窗口判定：contest.window = [起, 讫]（含起不含讫），unit = state.time（时）。
export function isContestOpen(contest, hour) {
  if (!contest || !Array.isArray(contest.window)) return false;
  return hour >= contest.window[0] && hour < contest.window[1];
}

export const hasContestStarted = (contest, hour) =>
  Array.isArray(contest?.window) && hour >= contest.window[0];
export const isContestOver = (contest, hour) =>
  Array.isArray(contest?.window) && hour >= contest.window[1];

// 参赛比分：七维加权和 + 运气浮动，满分约 100，对得上「门槛不超过 100」。
export function contestScore(char, contest) {
  const special = char?.special || {};
  let base = 0;
  for (const [key, weight] of Object.entries(contest.statLine || {})) {
    base += (Number(special[key]) || 0) * weight;
  }
  return Math.min(100, Math.round(base + random() * (contest.rollMax || 0)));
}

export function contestResult(char, contest) {
  const score = contestScore(char, contest);
  return { score, win: score > (contest.champion?.score ?? Infinity) };
}

// 下注开奖：按权重抽赢家，押中得 bet*odds。

// #752 跑马三段（设计稿 3.1 原样）：结构化段落结果交 AI 写，不预制句子。
// meiduoPrepDone（paoma_prep_meiduo_done）只加首段胜率 +10——梅朵赛前并辔试跑
// 把弯道的碎瓦暗桩都带你认过一遍。
export const RACE_TACTICS = {
  inner: { stat: "身法", riskDc: 6, bonus: 14, failPenalty: -8 },
  steady: { stat: "体魄", riskDc: 4, bonus: 8, failPenalty: -2 },
  sprint: { stat: "气运", riskDc: 5, bonus: 12, failPenalty: -5 },
};

// PAOMA-3：tactics 恰为四段四择（抢道/跟风/护马/冲刺）时走四段赛道（paomaEvents.resolveRace4）；
// 其余入参一律走下方旧三段——无马/旧调用同 rng 逐分不变（golden 测试锁）。
export function resolveHorseRace({ special, tactics = ["steady", "inner", "sprint"], rodePearl = false, horseFed = false, meiduoPrepDone = false, mountBonus = 0, horse = null, field = [], seedKey = "", rng }) {
  if (isRace4Tactics(tactics)) {
    return resolveRace4({
      special, tactics, horse, mountBonus, horseFed, meiduoPrepDone, field, seedKey,
      championScore: FESTIVAL_CONTESTS.saima.champion.score, rng,
    });
  }
  const roll = rng || random;
  // 缺失维度补 5（设计稿口径）；但真 0 就是 0——`|| 5` 会把 0 身法白送成 5，
  // 零属性选手反而躺赢（Review 实证），用空值兜底而不是假值兜底。
  const dim = (key) => (special?.[key] == null ? 5 : Number(special[key]) || 0);
  let score = dim("身法") * 4 + dim("体魄") * 2.5 + dim("气运") * 1.5;
  if (rodePearl) score += 12;
  if (horseFed) score += 6;
  score += Number(mountBonus) || 0;
  const segments = [];
  for (let i = 0; i < 3; i++) {
    const t = RACE_TACTICS[tactics[i]] || RACE_TACTICS.steady;
    const rate = Math.min(95, Math.max(20, 45 + (dim(t.stat) - t.riskDc) * 10 + (rodePearl ? 10 : 0) + (i === 0 && meiduoPrepDone ? 10 : 0)));
    const ok = roll() * 100 < rate;
    const delta = ok ? t.bonus : (rodePearl ? Math.ceil(t.failPenalty / 2) : t.failPenalty);
    score += delta;
    segments.push({ index: i, tactic: tactics[i], ok, delta });
  }
  const finalScore = Math.min(100, Math.max(10, Math.round(score)));
  return { finalScore, won: finalScore > FESTIVAL_CONTESTS.saima.champion.score, segments };
}

// 射箭三箭（设计稿 3.2）：每箭随机风向；读风模式风偏被悟性抵消，发力模式吃体魄加成但风偏全吃。
// 每箭只返回 {arrowScore,ring,wind} 结构化数据交 AI 写正文，不预制句子；rng 可注入，重裁稳定。
export const ARCHERY_WINDS = [
  { key: "无风", drift: 0 },
  { key: "微风", drift: 4 },
  { key: "侧风", drift: 8 },
  { key: "劲风", drift: 12 },
];
export const ARCHERY_MODES = {
  read: { key: "read", label: "读风" },
  power: { key: "power", label: "发力" },
};

export function resolveArcheryRound({ special, mode = "read", rng } = {}) {
  const roll = rng || random;
  const dim = (key) => (special?.[key] == null ? 5 : Number(special[key]) || 0);
  const arrows = [];
  let total = 0;
  for (let i = 0; i < 3; i++) {
    const wind = ARCHERY_WINDS[Math.floor(roll() * ARCHERY_WINDS.length)] || ARCHERY_WINDS[0];
    // 读风：悟性高者提前看破风路，风偏被抵消；发力：体魄加成但风怎么吹就怎么偏。
    const mitigation = mode === "read" ? dim("悟性") * 2 : 0;
    const powerBonus = mode === "power" ? dim("体魄") * 1.5 : 0;
    const base = dim("智谋") * 1.5 + dim("身法") * 1.5 + powerBonus;
    const driftHit = Math.max(0, wind.drift - mitigation);
    const arrowScore = Math.max(0, Math.round(Math.min(40, base + roll() * 12 - driftHit)));
    total += arrowScore;
    arrows.push({
      index: i,
      wind: wind.key,
      arrowScore,
      ring: arrowScore >= 32 ? "红心" : arrowScore >= 22 ? "内环" : arrowScore >= 10 ? "外环" : "脱靶",
    });
  }
  const finalScore = Math.min(100, total);
  return { finalScore, won: finalScore > FESTIVAL_CONTESTS.shejian.champion.score, arrows, mode };
}

export function pickBetWinner(contest) {
  const bettors = contest.bettors || [];
  const total = bettors.reduce((s, b) => s + b.weight, 0);
  let roll = random() * total;
  for (const b of bettors) {
    roll -= b.weight;
    if (roll <= 0) return b;
  }
  return bettors[bettors.length - 1];
}

export function resolveBet(contest, pickedName, bet, oddsMult = 1) {
  const winner = pickBetWinner(contest);
  const win = winner.name === pickedName;
  const pick = (contest.bettors || []).find((b) => b.name === pickedName);
  // WO-26M：人流局势热盘口，赔率乘盘口热度（无局势恒 1，赔付与改前一致）。
  const mult = Number.isFinite(oddsMult) && oddsMult > 0 ? oddsMult : 1;
  return {
    winner: winner.name,
    win,
    payout: win ? Math.round(bet * (pick?.odds || 1) * mult) : 0,
  };
}

// 女伴同游候选：好感 ≥ 60（好感度在 varTree.角色 下）；返回 { name, masked, note, favor, ok }。
export function companionCandidates(varTree, { flags = [] } = {}) {
  const chars = varTree?.角色 || {};
  return FESTIVAL_COMPANIONS.map((c) => {
    const favor = Number(chars[c.name]?.["好感度"]) || 0;
    // #752 U9：requiresFlag 条件（珍珠须 pearl_humanized 化形）不满足直接不出现在候选里。
    if (c.requiresFlag && !flags.includes(c.requiresFlag)) return { ...c, favor, ok: false, hidden: true };
    return { ...c, favor, ok: favor >= FESTIVAL_COMPANION_FAVOR };
  }).filter((c) => !c.hidden);
}

// 夜晚剧情窗口：戌亥之交，19–22 时。
export function isNightTalkHour(hour) {
  return hour >= 19 && hour <= 22;
}

// 子夜窗口：23 时。
export function isMidnightHour(hour) {
  return hour === 23;
}

// 子夜之变：三选一随机事件。
// #752 U11 设计稿 3.6：faction 加权——只用 main 已有势力键与已有 flag。
export function pickMidnightEvent({ varTree, flags = [], rng = random } = {}) {
  const rep = (f) => factionRepOf(varTree, f);
  const weights = [
    ["guan", rep("锦官城") < 0 ? 45 : 25],
    ["zei", rep("黑风寨") < 0 ? 40 : 15],
    ["xie", flags.includes("huanxijiao_dushi_reconciled") ? 10 : (rep("欢喜教") < 0 ? 35 : 20)],
  ];
  const total = weights.reduce((a, [, w]) => a + w, 0);
  let roll = rng() * total;
  let picked = weights[weights.length - 1][0];
  for (const [key, w] of weights) { roll -= w; if (roll < 0) { picked = key; break; } }
  return MIDNIGHT_EVENTS[picked];
}

// 跑马大会彩蛋旗「paoma_caidan_discount」：拿到彩旗情面后跑马集市全场八折。
// 旗标在 paomadahui-1 任务 onReach 里写一次，消费点只此一处——shopScreen 给
// 「跑马集市」的 repCoef 乘上这份情面（TradingScreen 里实付=折后价，显示实付一致）。
export const PAOMA_CAIDAN_PRICE_MOD = 0.8;
export function paomaMarketPriceMod(flags) {
  return (flags || []).includes("paoma_caidan_discount") ? PAOMA_CAIDAN_PRICE_MOD : 1;
}
