// COOK-7B 请厨差事（烹饪设计稿 L185/L187；江湖一生终版修订②：并入宴事掌勺线）。
// 全部确定性纯函数、零 AI：发布者取真实名册人物与真实据点；口味/禁忌评分只读复用
// 宴事掌勺 scoreBanquetRound + culinaryProfile（不另造评分）。红白喜事只出指引条目，
// 指向既有宴事三巡，不另结算（杜绝同一批菜双结）。
import { scoreBanquetRound } from "../../../plugins/dungeon/rules/feastBanquet.js";
import { dishTasteFacts } from "./culinaryProfile.js";
import { SHOP_SITES } from "./foodNetwork.js";
import { getResidentNpcs } from "../../data/npc/residentNpcs.js";
import { CATALOG_INDEX } from "../../data/items/catalog.js";
import { factionOfDistrict } from "../economy/factionRep.js";
import { COOKWARE_MILESTONES } from "../economy/cookArt.js";
import { QUALITY } from "../economy/equipment.js";
import { RECIPES, availableMaterials, isRecipeUnlocked } from "../economy/cooking.js";
import { dayOfTime } from "../economy/pouch.js";
import { ceremonyNpcAvailable } from "../npc/ceremonyNpcAvailable.js";

export const ERRAND_DISHES = 3;
export const ERRAND_WEEK_DAYS = 7;
export const ERRAND_DINERS_MAX = 3;
// 暂定数值（PR 正文列为待平衡）
export const ERRAND_BASE_PAY = Object.freeze({ 土司府: 60, 酒楼: 40, 喇嘛庙: 30 });
export const ERRAND_REP = 10;
export const ERRAND_OFFEND_REP = -5;
export const ZAOWANG_REP_MULT = 1.2;
export const SU_TANG_PROXY_SCORE = 65;
export const SU_TANG_PROXY_HOURS = 4;
export const ERRAND_TIERS = Object.freeze([
  { min: 80, label: "上席", mult: 1.5 },
  { min: 60, label: "合席", mult: 1 },
  { min: 40, label: "将就", mult: 0.6 },
  { min: -Infinity, label: "砸席", mult: 0 },
]);
export const ZAOWANG_FLAG = COOKWARE_MILESTONES.find((m) => m.count === 18).flag;

function hashOf(text) {
  let h = 2166136261;
  for (const ch of String(text)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return h;
}
const nameOf = (it) => (typeof it === "object" ? it?.name : it) || null;

// ── 酒：只认名录 tags（酒 / 酒饮 / 药酒），酒曲、醪糟等料不算 ─────────────
export const WINE_TAGS = Object.freeze(["酒", "酒饮", "药酒"]);
const NOT_WINE_RE = /酒曲|醪糟/;
const catalogOf = (it) => CATALOG_INDEX[nameOf(it)] || null;
export function isWineItem(it) {
  const name = nameOf(it);
  if (!name || NOT_WINE_RE.test(name)) return false;
  const own = typeof it === "object" && Array.isArray(it?.tags) ? it.tags : [];
  return [...own, ...(catalogOf(it)?.tags || [])].some((t) => WINE_TAGS.includes(t));
}
export const wineQualityRank = (it) => QUALITY.indexOf((typeof it === "object" && it?.quality) || catalogOf(it)?.quality || "白");
// 背包里第一件达标的酒（背包顺序确定性），无则 -1
export function pickWineIndex(inv, minQuality = "白") {
  const min = Math.max(0, QUALITY.indexOf(minQuality));
  return (inv || []).findIndex((it) => isWineItem(it) && wineQualityRank(it) >= min);
}

// ── 发布者：真实名册人物 × 真实据点 ─────────────────────────────────
const innKeeper = (site) => {
  const at = getResidentNpcs(site.district).filter((n) => n?.innerRoom === site.room && !n.beast);
  return at.find((n) => /掌柜|老板/.test(n.title || "")) || at[0] || null;
};
const publisher = (p) => Object.freeze({ ...p, faction: factionOfDistrict(p.district) });
export const ERRAND_PUBLISHERS = Object.freeze([
  publisher({ key: "tusi", kind: "土司府", npcName: "桑杰朵杰", district: "鱼定土司", inner: null, strict: false }),
  publisher({ key: "lama", kind: "喇嘛庙", npcName: "喇嘛庙住持", district: "喇嘛庙", inner: null, strict: true }),
  ...SHOP_SITES.map((s) => {
    const k = innKeeper(s);
    return k ? publisher({ key: `inn_${s.key}`, kind: "酒楼", npcName: k.name, district: s.district, inner: s.room, strict: false }) : null;
  }).filter(Boolean),
]);
export const publisherByKey = (key) => ERRAND_PUBLISHERS.find((p) => p.key === key) || null;
export const publisherNpc = (p) => getResidentNpcs(p?.district).find((n) => n.name === p?.npcName) || null;

export function errandLedgerOf(varTree) {
  const raw = varTree?.世界?.请厨差事 || {};
  return {
    active: raw.active && typeof raw.active === "object" ? raw.active : null,
    done: raw.done && typeof raw.done === "object" ? raw.done : {},
  };
}
export const errandWeek = (time) => Math.floor(dayOfTime(time) / ERRAND_WEEK_DAYS);
export const errandIdOf = (p, week) => `${p.key}_w${week}`;

// 红白喜事：在办宴事（非赛事、非跑马会期）只作指引，pointer 条目无酬无声誉
function ceremonyPointers(varTree) {
  return Object.entries(varTree?.世界?.盛事 || {})
    .filter(([id, c]) => c?.status === "running" && c?.cast?.kind !== "cookoff" && !id.startsWith("paomaFair_"))
    .map(([id, c]) => ({ id: `feast_${id}`, kind: "红白喜事", pointer: true, eventId: id, district: c?.cast?.district || null, host: c?.cast?.protagonist || null }));
}

// 差事板：每位发布者每周一单；发布者须在世、未离场、未入队。
export function errandBoard(state) {
  const week = errandWeek(state?.time);
  const { active, done } = errandLedgerOf(state?.varTree);
  const ok = ceremonyNpcAvailable(state || {});
  const errands = ERRAND_PUBLISHERS.filter((p) => {
    const npc = publisherNpc(p);
    const id = errandIdOf(p, week);
    return npc && ok(npc) && !done[id] && active?.id !== id;
  }).map((p) => ({ id: errandIdOf(p, week), key: p.key, kind: p.kind, npcName: p.npcName, district: p.district, inner: p.inner, faction: p.faction, strict: p.strict, pointer: false, pay: ERRAND_BASE_PAY[p.kind] }));
  return [...errands, ...ceremonyPointers(state?.varTree)];
}

// 食客：发布者 + 同据点至多两位真实在册人物（按差事 id 确定性抽），喇嘛庙全席加荤酒忌
export function errandDiners(state, p, id) {
  const ok = ceremonyNpcAvailable(state || {});
  const host = publisherNpc(p);
  const others = getResidentNpcs(p.district)
    .filter((n) => n?.name && n.name !== p.npcName && !n.beast && n.gender !== "雄" && n.gender !== "雌" && ok(n))
    .sort((a, b) => hashOf(`${id}:${a.name}`) - hashOf(`${id}:${b.name}`))
    .slice(0, ERRAND_DINERS_MAX - 1);
  return [host, ...others].filter(Boolean);
}

export function judgeErrandMenu(dishes, diners, { strict = false } = {}) {
  const extraTaboos = strict ? ["荤腥", "酒"] : [];
  return scoreBanquetRound(dishes, (diners || []).map((npc) => ({ name: npc.name, npc, extraTaboos })));
}

// 本单接下后在该据点（有内室则须同内室）亲手做的最近三道菜
export function errandDishes(ledger, active, p) {
  const mark = Number(active?.mark) || 0;
  return (ledger?.dishes || [])
    .filter((d) => (Number(d?.seq) || 0) > mark && d?.district === p.district && (p.inner ? d?.inner === p.inner : true))
    .slice(-ERRAND_DISHES);
}

// 苏唐全包代劳：按 RECIPES 顺序取背包料够的三道（喇嘛庙跳荤），料逐件扣
export function suTangProxyMenu(inv, p, unlockedRecipes = []) {
  const have = new Map(availableMaterials(inv).map((m) => [m.name, m.count]));
  const picks = [];
  for (const r of RECIPES) {
    if (picks.length >= ERRAND_DISHES) break;
    if (!isRecipeUnlocked(r, unlockedRecipes)) continue;
    const need = {};
    for (const m of r.materials) need[m] = (need[m] || 0) + 1;
    if (!Object.entries(need).every(([m, c]) => (have.get(m) || 0) >= c)) continue;
    const dish = { name: r.name, materials: [...r.materials], techniqueId: r.technique, flavorId: null, score: SU_TANG_PROXY_SCORE };
    if (p.strict && (dishTasteFacts(dish).meat || dishTasteFacts(dish).alcohol)) continue;
    for (const [m, c] of Object.entries(need)) have.set(m, have.get(m) - c);
    picks.push(dish);
  }
  return picks.length === ERRAND_DISHES ? picks : null;
}

export function errandPayout(p, round, { zaowang = false } = {}) {
  const offended = (round?.offendedNames || []).length > 0;
  const avg = Number(round?.roundAvg) || 0;
  const tier = ERRAND_TIERS.find((t) => avg >= t.min);
  if (offended) return { tier: "犯忌", pay: 0, rep: ERRAND_OFFEND_REP, offended };
  const base = ERRAND_REP * tier.mult;
  return {
    tier: tier.label,
    pay: Math.round((ERRAND_BASE_PAY[p.kind] || 0) * tier.mult),
    rep: Math.round(zaowang && base > 0 ? base * ZAOWANG_REP_MULT : base),
    offended,
  };
}
