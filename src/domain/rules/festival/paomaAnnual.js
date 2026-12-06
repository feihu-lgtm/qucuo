// G3 年度总魁落账（纯函数、确定性）：第 12 届正日过完后由 annualChampion 定本季总魁，
// 事实记进赛绩账 varTree.世界.跑马赛绩.总魁[季]（ai:false）。NPC 夺魁只记事实；
// 玩家夺魁记待领（claimed:false），本人到鱼定土司府领：称号旗 + 侠名 +30/季，传世金鞍只发首次。
import { annualChampion, LEAGUE_EDITIONS, PLAYER_KEY } from "./paomaLeague.js";

export const CHAMPION_LEDGER_KEY = "总魁";
export const ANNUAL_RENOWN = 30;
export const ANNUAL_TITLE_FLAG = "title_paoma_zongkui";
export const ANNUAL_SADDLE = "跑马山传世金鞍";
export const ANNUAL_CLAIM_DISTRICT = "鱼定土司";
export const ANNUAL_CLAIM_HOURS = 1;

const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);

export const readPaomaBook = (varTree) => {
  const book = varTree?.世界?.跑马赛绩;
  return isObj(book) ? book : {};
};

// varTree 写函数：fn(book, prev) → { ledger, world? }；返回 null 则原样不动（按最新账再验，幂等）。
export const championLedgerWrite = (fn) => (prev) => {
  const book = readPaomaBook(prev);
  const next = fn(book, prev);
  if (!next) return prev;
  const world = prev?.世界 || {};
  return { ...prev, 世界: { ...world, ...next.world, 跑马赛绩: { ...book, [CHAMPION_LEDGER_KEY]: next.ledger } } };
};

export function readChampionLedger(records) {
  const raw = isObj(records) ? records[CHAMPION_LEDGER_KEY] : null;
  return isObj(raw) ? raw : {};
}

// 当届之前已赛完 12 届、尚未记账的季。
export function dueChampionSeasons(records, monthIndex) {
  const ledger = readChampionLedger(records);
  const done = Math.floor((Math.max(1, Number(monthIndex) || 1) - 1) / LEAGUE_EDITIONS);
  const out = [];
  for (let s = 1; s <= done; s++) if (!isObj(ledger[s])) out.push(s);
  return out;
}

// 待记的总魁事实：{ [季]: { key, name, points, wins, player, claimed? } }；无待记返回 {}。
export function championFacts(records, monthIndex) {
  const out = {};
  for (const season of dueChampionSeasons(records, monthIndex)) {
    const top = annualChampion(season, records, season * LEAGUE_EDITIONS);
    if (!top) continue;
    const player = top.key === PLAYER_KEY;
    out[season] = { key: top.key, name: top.name, points: top.points, wins: top.wins, player, ...(player ? { claimed: false } : {}) };
  }
  return out;
}

export const pendingChampionClaims = (records) => Object.entries(readChampionLedger(records))
  .filter(([, e]) => isObj(e) && e.player === true && e.claimed === false)
  .map(([s]) => Number(s))
  .sort((a, b) => a - b);

// 传世金鞍唯一：账上发过或包里已有都不再发。
export const saddleGranted = (records, inv = []) =>
  Object.values(readChampionLedger(records)).some((e) => isObj(e) && e.saddle === true)
  || (inv || []).some((it) => it?.name === ANNUAL_SADDLE);
