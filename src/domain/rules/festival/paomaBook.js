// 跑马大会·PAOMA-4b 动态盘口与听墙角（纯函数、确定性，不写状态）。
// 参赛者真实状态取联赛推导（paomaLeague.fieldStates）；庄家只按「公开状态」开赔率：
// 伤退公开（人没到场），暗伤不公开——听墙角揭示后才计入。赛果取同届推导的 NPC 头名。
import { seededRand } from "../../../utils/seededRandom.js";
import { fieldStates, editionResults, PLAYER_KEY, INJURY_FORM } from "./paomaLeague.js";

export const HOUSE_EDGE = 0.1;
export const MIN_ODDS = 1.01;
export const BOOK_CONTESTS = ["shicai", "shuaijiao", "douchu", "duige", "doujiu"];

const round2 = (v) => Math.round(v * 100) / 100;
export const strengthWeight = (form) => (Math.max(0, Number(form) || 0) + 1) ** 2;
export const oddsFromChance = (p) => Math.max(MIN_ODDS, round2(1 / (p * (1 + HOUSE_EDGE))));

// 庄家眼里的状态：未揭示的暗伤不计（把 −3 加回去）。
export function publicForm(st, known = []) {
  return st.injured && !known.includes(st.npcId) ? st.form - INJURY_FORM : st.form;
}

export function oddsTable(contestId, monthIndex, records, known = []) {
  const field = fieldStates(contestId, monthIndex, records).filter((st) => !st.withdrawn);
  const weights = field.map((st) => strengthWeight(publicForm(st, known)));
  const total = weights.reduce((a, w) => a + w, 0) || 1;
  return field.map((st, i) => {
    const p = weights[i] / total;
    return { name: st.name, npcId: st.npcId, chance: p, odds: oddsFromChance(p), known: known.includes(st.npcId) };
  });
}

// 牌面参考赔率（无届无伤，只看底子）：给静态节目单展示用，实际下注以 oddsTable 为准。
export function referenceOdds(field) {
  const weights = field.map((p) => strengthWeight(p.power));
  const total = weights.reduce((a, w) => a + w, 0) || 1;
  return field.map((p, i) => ({ name: p.name, npcId: p.npcId, odds: oddsFromChance(weights[i] / total) }));
}

export function bookWinner(contestId, monthIndex, records) {
  return editionResults(contestId, monthIndex, records).find((r) => r.key !== PLAYER_KEY) || null;
}

// 赔率两位小数：按分整数相乘再取整，免浮点把 25×2.32 算成 57.999…
export const wagerPayout = (stake, odds, won) => (won ? Math.floor((stake * Math.round(odds * 100)) / 100) : 0);

// 听墙角：按「届 × 项」种子排定打听顺序，每次揭示下一位未知且到场者的真实状态。
export function intelOrder(contestId, monthIndex, records) {
  const ids = fieldStates(contestId, monthIndex, records).filter((st) => !st.withdrawn).map((st) => st.npcId);
  const r = seededRand(0, `paomaIntel|${contestId}|${monthIndex}`);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids;
}

export function nextIntel(contestId, monthIndex, records, known = []) {
  const id = intelOrder(contestId, monthIndex, records).find((k) => !known.includes(k));
  if (!id) return null;
  const st = fieldStates(contestId, monthIndex, records).find((s) => s.npcId === id);
  return { npcId: st.npcId, name: st.name, injured: st.injured, form: st.form };
}
