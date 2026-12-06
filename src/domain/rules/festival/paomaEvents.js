// 跑马大会·PAOMA-3 八大赛事重做（设计稿 7.3）：纯函数、确定性，不写状态。
// 每项赛事至少一次玩家策略选择；rng 由调用方按届种子化注入，同种子同选择逐分一致。
// 只返回结构化事实（段/趟/跤/轮/菜/签），正文由 AI 依事实现写，不预制句子。
import { random } from "../../../utils/rng.js";
import { spookCheck } from "./horseStable.js";
import { readCulinaryArts, seedCulinaryArts } from "../kitchen/culinaryArts.js";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
// 缺失维度补 5（与 resolveHorseRace 同口径）；真 0 就是 0。
const dim = (special, key) => (special?.[key] == null ? 5 : Number(special[key]) || 0);
const pick = (table, key, fallback) => (Object.hasOwn(table, key) ? key : fallback);

// 坐骑伤病超过此值不得上马背赛事（伤病 0~5）。
export const HORSE_RACE_INJURY_MAX = 3;

// —— 1. 四段策略跑马：起跑 → 河滩 → 山弯 → 冲刺，每段四选一 ——
export const RACE4_SEGMENTS = ["起跑", "河滩", "山弯", "冲刺"];
export const RACE4_TACTICS = {
  qiangdao: { label: "抢道", stat: "身法", dc: 6, gain: 10, fail: -6, stamina: -20, contact: true },
  genfeng: { label: "跟风", stat: "智谋", dc: 4, gain: 6, fail: -1, stamina: -8, contact: false },
  huma: { label: "护马", stat: "体魄", dc: 3, gain: 2, fail: 0, stamina: 12, contact: false, guard: true },
  chongci: { label: "冲刺", stat: "体魄", dc: 5, gain: 14, fail: -5, stamina: -30, contact: true },
};
export const RACE4_TRIP_PENALTY = -8;
export const RACE4_TRIP_STAMINA = -10;
export const RACE4_SCATTER_PENALTY = -4;
export const RACE4_SCATTER_CHANCE = 25;
export const RACE4_EXHAUSTED = 20;
export const RACE4_SPRINT_MIN = 30;

// 四段模式只认「恰好 4 段且每段都是四择之一」；其余一律走旧三段（旧结算逐分不变）。
export const isRace4Tactics = (tactics) =>
  Array.isArray(tactics) && tactics.length === 4 && tactics.every((k) => Object.hasOwn(RACE4_TACTICS, k));

export const raceStartStamina = (horse) => clamp(50 + Math.floor((Number(horse?.耐力) || 0) / 2), 0, 100);

// 对抗段被使绊子的几率：身法越好、马胆越大越躲得开，夹 5~60。
export function tripChance(special, horse) {
  return clamp(35 - (dim(special, "身法") - 5) * 4 - (horse ? Math.floor(horse.胆气 / 10) : 0), 5, 60);
}

export function resolveRace4({
  special, tactics, horse = null, mountBonus = 0, horseFed = false, meiduoPrepDone = false,
  field = [], seedKey = "", championScore = 100, rng,
}) {
  const roll = rng || random;
  let score = dim(special, "身法") * 4 + dim(special, "体魄") * 2.5 + dim(special, "气运") * 1.5
    + (Number(mountBonus) || 0) + (horseFed ? 6 : 0);
  let stamina = raceStartStamina(horse);
  let position = 4;
  // 惊马：同场有坐骑记恨的骑手，按 spookCheck 种子化判一次（只罚一次，按名单顺序取第一个惊的）。
  let spook = null;
  for (const r of field) {
    const s = spookCheck(horse, r.name, seedKey);
    if (s.spooked) { spook = { rider: r.name, npcId: r.npcId, delta: s.delta }; break; }
  }
  if (spook) score += spook.delta;
  const trippers = field.filter((r) => r.dirty);
  const courage = horse ? Math.floor((horse.胆气 - 50) / 5) : 0;
  const segments = [];
  const trips = [];
  for (let i = 0; i < RACE4_SEGMENTS.length; i++) {
    const key = tactics[i];
    const t = RACE4_TACTICS[key];
    // 每段固定抽三次：选择只改阈值、不改随机序列——同种子下不同策略可逐段对照。
    const okRoll = roll();
    const hazardRoll = roll();
    const tripRoll = roll();
    const exhausted = stamina < RACE4_EXHAUSTED;
    const forcedFail = key === "chongci" && stamina < RACE4_SPRINT_MIN;
    const rate = clamp(45 + (dim(special, t.stat) - t.dc) * 10 + courage
      + (i === 0 && meiduoPrepDone ? 10 : 0) - (exhausted ? 20 : 0), 20, 95);
    const ok = !forcedFail && okRoll * 100 < rate;
    let delta = ok ? t.gain : t.fail;
    stamina = clamp(stamina + t.stamina, 0, 100);
    const events = [];
    if (RACE4_SEGMENTS[i] === "河滩" && !t.guard && hazardRoll * 100 < RACE4_SCATTER_CHANCE) {
      delta += RACE4_SCATTER_PENALTY;
      events.push({ type: "撒瓦" });
    }
    if (t.contact && trippers.length && tripRoll * 100 < tripChance(special, horse)) {
      const r = trippers[i % trippers.length];
      delta += RACE4_TRIP_PENALTY;
      stamina = clamp(stamina + RACE4_TRIP_STAMINA, 0, 100);
      events.push({ type: "使绊子", rider: r.name, npcId: r.npcId });
      trips.push({ rider: r.name, npcId: r.npcId, segment: i });
    }
    score += delta;
    position = clamp(position - Math.sign(delta) * Math.ceil(Math.abs(delta) / 5), 1, 8);
    segments.push({ index: i, name: RACE4_SEGMENTS[i], tactic: key, ok, forcedFail, rate, delta, stamina, position, events });
  }
  const finalScore = clamp(Math.round(score), 10, 100);
  return { mode: "four", finalScore, won: finalScore > championScore, segments, trips, spook, stamina };
}

// —— 4. 马上拾彩：三趟，每趟选马速（疾/稳/缓），马速与身法间做风险博弈 ——
export const SHICAI_PACES = {
  ji: { label: "疾", risk: 30, points: 34 },
  wen: { label: "稳", risk: 10, points: 24 },
  huan: { label: "缓", risk: 0, points: 14 },
};

export function resolveShicai({ special, horse = null, paces = [], championScore = 100, rng }) {
  const roll = rng || random;
  const speedBonus = horse ? Math.floor(horse.速度 / 20) : 0;
  const courage = horse ? Math.floor((horse.胆气 - 50) / 5) : 0;
  const injury = horse ? horse.伤病 * 5 : 0;
  const passes = [];
  let total = 0;
  for (let i = 0; i < 3; i++) {
    const key = pick(SHICAI_PACES, paces[i], "wen");
    const p = SHICAI_PACES[key];
    const rate = clamp(50 + (dim(special, "身法") - 5) * 8 + courage - p.risk - injury, 10, 95);
    const ok = roll() * 100 < rate;
    const points = ok ? p.points + speedBonus : 0;
    total += points;
    passes.push({ index: i, pace: key, ok, rate, points });
  }
  const finalScore = clamp(total, 0, 100);
  return { finalScore, won: finalScore > championScore, passes };
}

// —— 三轮两胜通用：赢两轮即止；分数 = round(100×胜轮/3)，魁首线 50 ——
function boutChance(power, oppPower, adv) {
  return clamp(Math.round(50 + (power - oppPower) * 5 + adv), 5, 95);
}
function weightedPick(r, weights) {
  const entries = Object.entries(weights);
  const total = entries.reduce((a, [, w]) => a + w, 0);
  let x = r * total;
  for (const [k, w] of entries) { x -= w; if (x < 0) return k; }
  return entries[entries.length - 1][0];
}
const boutsScore = (won) => Math.round((100 * won) / 3);

// —— 5. 康巴摔跤：抢把 / 卸力 / 硬顶 三择相克，拼体魄与根骨 ——
export const WRESTLE_MOVES = {
  qiangba: { label: "抢把", beats: "xieli" },
  xieli: { label: "卸力", beats: "yingding" },
  yingding: { label: "硬顶", beats: "qiangba" },
};
export const WRESTLE_ADV = 15;
// 扎巴是康巴总教头，偏好硬顶（公开倾向，玩家据此选招）。
export const WRESTLE_OPP = { power: 7, weights: { yingding: 50, qiangba: 30, xieli: 20 } };

export function resolveWrestling({ special, moves = [], opp = WRESTLE_OPP, rng }) {
  const roll = rng || random;
  const power = dim(special, "体魄") * 0.6 + dim(special, "根骨") * 0.4;
  const bouts = [];
  let won = 0;
  let lost = 0;
  for (let i = 0; i < 3 && won < 2 && lost < 2; i++) {
    const move = pick(WRESTLE_MOVES, moves[i], "xieli");
    const oppMove = weightedPick(roll(), opp.weights);
    const adv = WRESTLE_MOVES[move].beats === oppMove ? WRESTLE_ADV : WRESTLE_MOVES[oppMove].beats === move ? -WRESTLE_ADV : 0;
    const chance = boutChance(power, opp.power, adv);
    const ok = roll() * 100 < chance;
    if (ok) won += 1; else lost += 1;
    bouts.push({ index: i, move, oppMove, chance, won: ok });
  }
  return { finalScore: boutsScore(won), won: won >= 2, boutsWon: won, bouts };
}

// —— 6. 藏汉对歌：情歌 / 赞歌 / 盘歌，各吃一维；对上歌手起的调另加 15 ——
export const SONG_KINDS = {
  qingge: { label: "情歌", stat: "魅力" },
  zange: { label: "赞歌", stat: "悟性" },
  pange: { label: "盘歌", stat: "智谋" },
};
export const SONG_MATCH_ADV = 15;
export const SONG_OPP = { power: 6, weights: { qingge: 40, pange: 35, zange: 25 } };

export function resolveDuige({ special, songs = [], opp = SONG_OPP, rng }) {
  const roll = rng || random;
  const rounds = [];
  let won = 0;
  let lost = 0;
  for (let i = 0; i < 3 && won < 2 && lost < 2; i++) {
    const song = pick(SONG_KINDS, songs[i], "qingge");
    const call = weightedPick(roll(), opp.weights);
    const chance = boutChance(dim(special, SONG_KINDS[song].stat), opp.power, song === call ? SONG_MATCH_ADV : 0);
    const ok = roll() * 100 < chance;
    if (ok) won += 1; else lost += 1;
    rounds.push({ index: i, song, call, chance, won: ok });
  }
  return { finalScore: boutsScore(won), won: won >= 2, roundsWon: won, rounds };
}

// —— 8. 草原斗酒：硬喝 / 逼酒 / 赖酒。硬喝醉意累积；赖酒省酒但可能被识破 ——
export const DRINK_TACTICS = {
  yinghe: { label: "硬喝", stat: "体魄", drunk: 2, adv: 0 },
  bijiu: { label: "逼酒", stat: "根骨", drunk: 1, adv: -5 },
  laijiu: { label: "赖酒", stat: "智谋", drunk: 0, adv: 10 },
};
export const DRINK_DRUNK_STEP = 5;
export const DRINK_CAUGHT_PENALTY = 10;
export const DRINK_OPP = { power: 6 };
export const laijiuCaughtChance = (special) => clamp(40 - (dim(special, "智谋") - 5) * 6, 5, 80);

export function resolveDrinking({ special, tactics = [], opp = DRINK_OPP, rng }) {
  const roll = rng || random;
  const rounds = [];
  let won = 0;
  let lost = 0;
  let drunk = 0;
  let shame = 0;
  for (let i = 0; i < 3 && won < 2 && lost < 2; i++) {
    const key = pick(DRINK_TACTICS, tactics[i], "yinghe");
    const t = DRINK_TACTICS[key];
    const caughtRoll = roll();
    const winRoll = roll();
    const caught = key === "laijiu" && caughtRoll * 100 < laijiuCaughtChance(special);
    const chance = boutChance(dim(special, t.stat), opp.power, t.adv - drunk * DRINK_DRUNK_STEP - shame);
    const ok = !caught && winRoll * 100 < chance;
    drunk += t.drunk;
    if (caught) shame += DRINK_CAUGHT_PENALTY;
    if (ok) won += 1; else lost += 1;
    rounds.push({ index: i, tactic: key, caught, chance, drunk, won: ok });
  }
  return { finalScore: boutsScore(won), won: won >= 2, roundsWon: won, rounds };
}

// —— 7. 斗厨台：三道菜各选菜路（硬菜/药膳/清鲜），三评委按口味打分 ——
export const DISH_STYLES = {
  yingcai: { label: "硬菜", art: "刀法" },
  yaoshan: { label: "药膳", art: "内功" },
  qingxian: { label: "清鲜", art: "轻功" },
};
export const COOK_VARIETY_BONUS = 6;

// 灶艺账本（varTree.世界.灶艺）在场读账本，未落账时按七维播种（与 culinaryArts 同口径）。
export function cookArtsOf(varTree, special) {
  return varTree?.世界?.灶艺?.arts ? readCulinaryArts(varTree) : seedCulinaryArts(special);
}

export function resolveCookOff({ arts = {}, styles = [], judges = [], championScore = 100, rng }) {
  const roll = rng || random;
  const courses = [];
  let sum = 0;
  for (let i = 0; i < 3; i++) {
    const style = pick(DISH_STYLES, styles[i], "yingcai");
    const base = Math.floor((Number(arts[DISH_STYLES[style].art]) || 0) / 10);
    const marks = judges.map((j) => ({
      judge: j.name,
      npcId: j.npcId,
      mark: clamp(base + (j.taste?.[style] || 0) + Math.floor(roll() * 3) - 1, 0, 10),
    }));
    const total = marks.reduce((a, m) => a + m.mark, 0);
    sum += total;
    courses.push({ index: i, style, base, marks, total });
  }
  const variety = new Set(courses.map((c) => c.style)).size === 3 ? COOK_VARIETY_BONUS : 0;
  const maxSum = Math.max(1, judges.length * 10 * 3);
  const finalScore = clamp(Math.round((sum * 100) / maxSum) + variety, 0, 100);
  return { finalScore, won: finalScore > championScore, courses, variety };
}

// —— 3. 八人淘汰比武：八进四、半决按签表裁，伤势带入下一轮；决赛上擂台 ——
export const WUBI_STANCES = {
  quanli: { label: "全力", power: 2, injury: 12 },
  wenshou: { label: "稳守", power: 0, injury: 6 },
  liuli: { label: "留力", power: -1, injury: 2 },
};
export const WUBI_LOSS_INJURY = 6;

export function resolveWubiBracket({ special, stances = [], entrants = [], rng }) {
  const roll = rng || random;
  const order = [...entrants];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(roll() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const qf = order[0];
  const sf = (order[2]?.power ?? -Infinity) > (order[1]?.power ?? -Infinity) ? order[2] : order[1];
  const power = (dim(special, "根骨") + dim(special, "体魄") + dim(special, "身法")) / 3;
  const rounds = [];
  let injury = 0;
  for (const [stage, opp, idx] of [["八进四", qf, 0], ["半决", sf, 1]]) {
    if (!opp) break;
    const stance = pick(WUBI_STANCES, stances[idx], "wenshou");
    const s = WUBI_STANCES[stance];
    // 上限 100：实力碾压者必胜——届种子单抽偏高时也不会整届无人能进决赛。
    const chance = clamp(Math.round(50 + (power + s.power - opp.power) * 6 - Math.floor(injury / 4)), 10, 100);
    const won = roll() * 100 < chance;
    injury += s.injury + (won ? 0 : WUBI_LOSS_INJURY);
    rounds.push({ stage, opponent: opp.name, npcId: opp.npcId, stance, chance, won, injury });
    if (!won) break;
  }
  const reachedFinal = rounds.length === 2 && rounds.every((r) => r.won);
  return { rounds, reachedFinal, injury };
}
