// 跑马大会·PAOMA-4a 十二届联赛与对手成长（纯函数、确定性，不写状态）。
// 唯一事实来源是赛绩账 varTree.世界.跑马赛绩（玩家各届各项成绩）；NPC 对手每届状态与成绩
// 由「届 × 项 × 人」种子 + 往届赛绩推导，不另存账。积分、赛程、排名、年度总魁全由此算出。
import { seededRand } from "../../../utils/seededRandom.js";
import { PAOMA_LEAGUE_FIELDS, RACE_FIELD } from "../../data/festival/festivalData.js";
import { riderHorse, normalizeHorse, mountRaceBonus } from "./horseStable.js";
import { PAOMA_CYCLE_DAYS } from "./paomaSchedule.js";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const LEAGUE_EDITIONS = 12;
export const LEAGUE_POINTS = [10, 7, 5, 3, 2, 1];
export const PLAYER_KEY = "player";
export const FORM_GROWTH_EVERY = 4;
export const FORM_GROWTH_MAX = 3;
export const INJURY_CHANCE = 12;
export const WITHDRAW_CHANCE = 4;
export const INJURY_FORM = -3;
export const REVENGE_FORM = 1;

export const seasonOf = (monthIndex) => Math.max(1, Math.ceil((Number(monthIndex) || 1) / LEAGUE_EDITIONS));
export const seasonEditions = (season) =>
  Array.from({ length: LEAGUE_EDITIONS }, (_, i) => (season - 1) * LEAGUE_EDITIONS + i + 1);

export function leagueSchedule(season) {
  return seasonEditions(season).map((monthIndex, i) => ({
    monthIndex, round: i + 1, day: monthIndex * PAOMA_CYCLE_DAYS, contests: Object.keys(PAOMA_LEAGUE_FIELDS),
  }));
}

// 旧档/坏账兜底：只认对象形状的届与条目，其余按空。
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
export function playerEntry(records, monthIndex, contestId) {
  const ed = isObj(records) ? records[monthIndex] : null;
  const entry = isObj(ed) ? ed[contestId] : null;
  return isObj(entry) ? entry : null;
}

// 玩家当届是否夺魁：比武看决赛胜负（finalWin），其余看 win。
export const playerWon = (contestId, entry) => (contestId === "wubi" ? entry?.finalWin === true : entry?.win === true);

// PAOMA-4c 骑手坐骑本届状态：底马由 riderHorse 定，本届变动（如被下料）记在
// 赛绩账同届的「骑手坐骑」下——联赛/盘口/赛果都从这里读，单一事实源。
export const HORSE_CONTESTS = ["saima", "shicai"];
export const RIDER_HORSE_KEY = "骑手坐骑";
export const HORSE_FORM_CAP = 5;
export const riderHorses = () => RACE_FIELD.map(riderHorse);

export function riderHorseOf(records, monthIndex, npcId) {
  const rider = RACE_FIELD.find((r) => r.npcId === npcId);
  if (!rider) return null;
  const base = riderHorse(rider);
  const ed = isObj(records) ? records[monthIndex] : null;
  const live = isObj(ed) && isObj(ed[RIDER_HORSE_KEY]) ? ed[RIDER_HORSE_KEY][npcId] : null;
  return isObj(live) ? normalizeHorse({ ...base, ...live, id: base.id, owner: base.owner, origin: base.origin }) : base;
}

// 坐骑折成状态值：只算本届相对底马的变化（未动过的马恒 0，旧赛果逐分不变）。
export function horseFormDelta(records, monthIndex, npcId) {
  const horse = riderHorseOf(records, monthIndex, npcId);
  if (!horse) return 0;
  const base = riderHorse(RACE_FIELD.find((r) => r.npcId === npcId));
  return clamp(Math.round((mountRaceBonus(horse) - mountRaceBonus(base)) / 3), -HORSE_FORM_CAP, HORSE_FORM_CAP) || 0;
}

// 对手成长：每 4 届 +1（封顶 +3）；当届 ±2 起伏；上届被玩家夺魁则全员憋劲 +1；
// 12% 带伤（状态 −3），其中 4% 直接退赛。
export function competitorState(contestId, npc, monthIndex, records) {
  const r = seededRand(0, `paomaForm|${contestId}|${npc.npcId}|${monthIndex}`);
  const growth = Math.min(FORM_GROWTH_MAX, Math.floor((monthIndex - 1) / FORM_GROWTH_EVERY));
  const jitter = Math.floor(r() * 5) - 2;
  const injuryRoll = r() * 100;
  const revenge = playerWon(contestId, playerEntry(records, monthIndex - 1, contestId));
  const injured = injuryRoll < INJURY_CHANCE;
  const withdrawn = injuryRoll < WITHDRAW_CHANCE;
  const horse = HORSE_CONTESTS.includes(contestId) ? horseFormDelta(records, monthIndex, npc.npcId) : 0;
  const form = Math.max(0, npc.power + growth + jitter + (revenge ? REVENGE_FORM : 0) + (injured ? INJURY_FORM : 0) + horse);
  return { name: npc.name, npcId: npc.npcId, power: npc.power, form, growth, injured, withdrawn, revenge, horse };
}

// gone：生死簿上已不在世者（slainNames），本届起按伤退出场——过往届次的赛绩照留。
const NO_GONE = new Set();
export const fieldStates = (contestId, monthIndex, records, gone = NO_GONE) =>
  (PAOMA_LEAGUE_FIELDS[contestId] || []).map((npc) => {
    const st = competitorState(contestId, npc, monthIndex, records);
    return gone.has(npc.name) ? { ...st, withdrawn: true } : st;
  });

export function npcScore(contestId, st, monthIndex) {
  const perf = Math.floor(seededRand(0, `paomaPerf|${contestId}|${st.npcId}|${monthIndex}`)() * 20);
  return clamp(st.form * 9 + perf, 0, 100);
}

// 玩家名次：夺魁第 1；未夺魁按得分插进 NPC 名次（至少第 2）。比武看八人签/决赛。
export function playerPlace(contestId, entry, npcScores) {
  if (!entry) return null;
  if (contestId === "wubi") {
    if (entry.finalWin === true) return 1;
    if (entry.reachedFinal) return 2;
    return (entry.rounds || []).length >= 2 ? 3 : 5;
  }
  if (entry.win) return 1;
  const score = Number(entry.score) || 0;
  return Math.max(2, 1 + npcScores.filter((s) => s > score).length);
}

const pointsOf = (place) => LEAGUE_POINTS[place - 1] || 0;

export function editionResults(contestId, monthIndex, records, gone) {
  const npcs = fieldStates(contestId, monthIndex, records, gone)
    .filter((st) => !st.withdrawn)
    .map((st) => ({ key: st.npcId, name: st.name, npcId: st.npcId, score: npcScore(contestId, st, monthIndex) }))
    .sort((a, b) => b.score - a.score || a.key.localeCompare(b.key));
  const entry = playerEntry(records, monthIndex, contestId);
  const place = playerPlace(contestId, entry, npcs.map((n) => n.score));
  let order = [...npcs];
  let below = [];
  // 比武：被玩家在签上击败的人排在玩家之后；击败玩家的人排在玩家之前。
  if (contestId === "wubi" && entry) {
    const rounds = Array.isArray(entry.rounds) ? entry.rounds.filter((r) => r && typeof r === "object") : [];
    const beaten = new Set(rounds.filter((r) => r.won).map((r) => r.opponent));
    below = order.filter((n) => beaten.has(n.name));
    order = order.filter((n) => !beaten.has(n.name));
    const conqueror = rounds.find((r) => !r.won)?.opponent;
    const ci = order.findIndex((n) => n.name === conqueror);
    if (place && ci >= place - 1) order.splice(Math.max(0, place - 2), 0, ...order.splice(ci, 1));
  }
  if (place) order.splice(Math.min(place - 1, order.length), 0, { key: PLAYER_KEY, name: "主角", npcId: null, score: Number(entry.score) || null });
  order = [...order, ...below];
  return order.map((row, i) => ({ ...row, place: i + 1, points: pointsOf(i + 1) }));
}

// 季积分榜：本季各届（≤ uptoMonth）各项积分累加；同分比夺魁次数，再按 key 定序。
export function seasonStandings(season, records, uptoMonth = season * LEAGUE_EDITIONS) {
  const table = new Map();
  for (const m of seasonEditions(season)) {
    if (m > uptoMonth) break;
    for (const contestId of Object.keys(PAOMA_LEAGUE_FIELDS)) {
      for (const row of editionResults(contestId, m, records)) {
        const cur = table.get(row.key) || { key: row.key, name: row.name, npcId: row.npcId, points: 0, wins: 0 };
        cur.points += row.points;
        if (row.place === 1) cur.wins += 1;
        table.set(row.key, cur);
      }
    }
  }
  return [...table.values()].sort((a, b) => b.points - a.points || b.wins - a.wins || a.key.localeCompare(b.key));
}

// 年度总魁：本季第 12 届赛完（uptoMonth ≥ 季末届）才产生，取积分榜首。
export function annualChampion(season, records, uptoMonth) {
  if (uptoMonth < season * LEAGUE_EDITIONS) return null;
  return seasonStandings(season, records, season * LEAGUE_EDITIONS)[0] || null;
}
