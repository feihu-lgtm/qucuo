// 跑马大会·PAOMA-4b 动态盘口与听墙角（纯函数、确定性，不写状态）。
// 参赛者真实状态取联赛推导（paomaLeague.fieldStates）；庄家只按「公开状态」开赔率：
// 伤退公开（人没到场），暗伤不公开——听墙角揭示后才计入。赛果取同届推导的 NPC 头名。
import { seededRand } from "../../../utils/seededRandom.js";
import { fieldStates, editionResults, PLAYER_KEY, INJURY_FORM } from "./paomaLeague.js";
import { normalizeHorse } from "./horseStable.js";
import { RENOWN_TIERS } from "../life/renown.js";

export const HOUSE_EDGE = 0.1;
export const MIN_ODDS = 1.01;
export const BOOK_CONTESTS = ["shicai", "shuaijiao", "douchu", "duige", "doujiu"];

const round2 = (v) => Math.round(v * 100) / 100;
export const strengthWeight = (form) => (Math.max(0, Number(form) || 0) + 1) ** 2;
export const oddsFromChance = (p) => Math.max(MIN_ODDS, round2(1 / (p * (1 + HOUSE_EDGE))));

// 庄家眼里的状态：未揭示的暗伤不计（把 −3 加回去）；放假风声按「暗伤」口径压低公开状态。
// 听墙角已揭示（known）者一律取真实状态——真情报压过假风声。风声只进公开状态，不进赛果推导。
export const RUMOR_FORM = INJURY_FORM;
export function publicForm(st, known = [], rumors = []) {
  if (known.includes(st.npcId)) return st.form;
  const shown = st.injured ? st.form - INJURY_FORM : st.form;
  return rumors.includes(st.npcId) ? shown + RUMOR_FORM : shown;
}

export function oddsTable(contestId, monthIndex, records, known = [], rumors = [], gone) {
  const field = fieldStates(contestId, monthIndex, records, gone).filter((st) => !st.withdrawn);
  const weights = field.map((st) => strengthWeight(publicForm(st, known, rumors)));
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

export function bookWinner(contestId, monthIndex, records, gone) {
  return editionResults(contestId, monthIndex, records, gone).find((r) => r.key !== PLAYER_KEY) || null;
}

// 赔率两位小数：按分整数相乘再取整，免浮点把 25×2.32 算成 57.999…
export const wagerPayout = (stake, odds, won) => (won ? Math.floor((stake * Math.round(odds * 100)) / 100) : 0);

// 听墙角：按「届 × 项」种子排定打听顺序，每次揭示下一位未知且到场者的真实状态。
export function intelOrder(contestId, monthIndex, records, gone) {
  const ids = fieldStates(contestId, monthIndex, records, gone).filter((st) => !st.withdrawn).map((st) => st.npcId);
  const r = seededRand(0, `paomaIntel|${contestId}|${monthIndex}`);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids;
}

export function nextIntel(contestId, monthIndex, records, known = [], gone) {
  const id = intelOrder(contestId, monthIndex, records, gone).find((k) => !known.includes(k));
  if (!id) return null;
  const st = fieldStates(contestId, monthIndex, records, gone).find((s) => s.npcId === id);
  return { npcId: st.npcId, name: st.name, injured: st.injured, form: st.form };
}

// —— PAOMA-4c 下料：只认名录 tags 含「毒药」之物；落到骑手坐骑本届状态（伤病↑心情↓）。
// 被抓与否按「骑手 × 届」种子 + 身法/气运确定性判定，同一手永远同一结果。
export const DOPE_TAG = "毒药";
export const DOPE_EFFECT = { 伤病: 2, 心情: -20 };
export const DOPE_CAUGHT_FAVOR = -20;
export const DOPE_CAUGHT_RENOWN = -15;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const dim = (special, key) => (special?.[key] == null ? 5 : Number(special[key]) || 0);

export const isDopeItem = (entry) => Array.isArray(entry?.tags) && entry.tags.includes(DOPE_TAG);
export const dopeCatchChance = (special) =>
  clamp(45 - (dim(special, "身法") - 5) * 5 - (dim(special, "气运") - 5) * 3, 10, 80);
export const dopeCaught = (npcId, monthIndex, special) =>
  seededRand(0, `paomaDope|${npcId}|${monthIndex}`)() * 100 < dopeCatchChance(special);
export const dopedHorse = (horse) =>
  normalizeHorse({ ...horse, 伤病: horse.伤病 + DOPE_EFFECT.伤病, 心情: horse.心情 + DOPE_EFFECT.心情, doped: true });

// —— PAOMA-4d 放假风声：被识破与否按「项 × 人 × 届」种子 + 魅力/悟性确定性判定。
export const RUMOR_CAUGHT_FAVOR = -10;
export const RUMOR_CAUGHT_RENOWN = -10;
export const rumorCatchChance = (special) =>
  clamp(40 - (dim(special, "魅力") - 5) * 4 - (dim(special, "悟性") - 5) * 3, 10, 75);
export const rumorCaught = (contestId, npcId, monthIndex, special) =>
  seededRand(0, `paomaRumor|${contestId}|${npcId}|${monthIndex}`)() * 100 < rumorCatchChance(special);

// —— PAOMA-4c 坐庄：商名到「一方名手」档（读 renown.js 档位，不写死数字）可开盘。
// 看客注金按「项 × 人 × 届」种子 + 胜率分摊；赔率与赛果同 oddsTable/bookWinner 一本账。
export const BANK_RENOWN_KIND = "商名";
export const BANK_TIER_LABEL = "一方名手";
export const bankFloor = () => RENOWN_TIERS.find((t) => t.label === BANK_TIER_LABEL).floor;

export function crowdStakes(contestId, monthIndex, table, pool) {
  const w = table.map((o) => o.chance * (0.5 + seededRand(0, `paomaCrowd|${contestId}|${o.npcId}|${monthIndex}`)()));
  const total = w.reduce((a, x) => a + x, 0) || 1;
  return table.map((o, i) => ({ name: o.name, npcId: o.npcId, odds: o.odds, stake: Math.floor((pool * w[i]) / total) }));
}

const sumOf = (rows, k) => rows.reduce((a, r) => a + r[k], 0);

// 庄家账：看客净额 + 庄家净额 = 0（house = 收注 − 赔付）。
export function bankLedger(stakes, winnerNpcId) {
  const rows = stakes.map((s) => ({ ...s, payout: wagerPayout(s.stake, s.odds, s.npcId === winnerNpcId) }));
  const takings = sumOf(rows, "stake");
  const paid = sumOf(rows, "payout");
  return { rows, takings, paid, house: takings - paid, crowd: paid - takings };
}

// 最坏一门（任一人夺魁）庄家要倒贴的银两；不倒贴为 0。
export const bankWorstLoss = (stakes) => {
  const takings = sumOf(stakes, "stake");
  return Math.max(0, ...stakes.map((s) => wagerPayout(s.stake, s.odds, true) - takings));
};

// 赔付不足：盘口逐两收小到「最坏一门也赔得起身上银两」为止；收到不足每人一两则拒开。
export function fitBankPool(contestId, monthIndex, table, pool, money) {
  for (let p = pool; p >= table.length; p--) {
    const stakes = crowdStakes(contestId, monthIndex, table, p);
    if (bankWorstLoss(stakes) <= money) return { pool: p, stakes };
  }
  return null;
}
