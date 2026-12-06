// PAOMA-2 马与马厩（设计稿 §7.2 / §18）：坐骑六维 + 四来源 + 喂料 + 记仇。
// 纯函数、确定性（同 key 同结果）、零 AI：名字与来历留给后续叙事批，数值由这里锁死。
// 马厩状态存 varTree.世界.马厩 = { horses, active }，由 features/festival/logic.js 经 applyResult 落账。
import { seededRand } from "../../../utils/seededRandom.js";

export const HORSE_TEMPERS = ["烈", "稳", "狡", "怯"];
export const STABLE_CAP = 3;
// 真实地点：鱼定村·溪边小屋（家园）与后山平台·客栈后院大马厩（驯马老汉的槽头）。
export const STABLE_ROOMS = ["溪边小屋", "客栈后院大马厩"];
// 真实地点：大草甸 district 的两处野地。
export const WILD_HORSE_ROOMS = ["草甸边缘", "草甸深处"];
// 四来源，npc 均为现有 resident；野马与彩头无卖家。
export const HORSE_SOURCES = {
  马帮: { label: "康巴马帮购入", npcId: "resident_lancuo", npcName: "锅庄大掌柜兰措", district: "打箭炉", breed: "康巴马" },
  驯野: { label: "大草甸驯野马", npcId: null, npcName: null, district: "大草甸", breed: "草甸野马" },
  暂借: { label: "跑马山暂借", npcId: "resident_zhaba", npcName: "康巴总教头·扎巴", district: "打箭炉", breed: "跑马山教马" },
  彩头: { label: "赛事夺魁彩头", npcId: null, npcName: null, district: "后山平台", breed: "赛会名驹" },
};
// 只收名录里真实存在的通货草料（不收任务专属物）；每种吃下去的数值加成锁死。
export const HORSE_FEEDS = {
  黑豆健蹄料: { 速度: 2, 心情: 5 },
  一袋青稞精料: { 耐力: 2, 心情: 5 },
  晒干的苜蓿草: { 心情: 8 },
  雪山野蜂蜜: { 耐力: 1, 心情: 10 },
};
const RANGE = { 速度: [0, 100], 耐力: [0, 100], 胆气: [0, 100], 伤病: [0, 5], 心情: [0, 100] };
const COATS = ["枣红", "青骢", "乌骓", "银鬃", "黄骠"];
const TEMPER_TAME_DC = { 烈: 15, 狡: 10, 怯: 5, 稳: 0 };
const TEMPER_SPOOK = { 烈: 20, 怯: 30, 狡: 0, 稳: -20 };
export const GRUDGE_MAX = 3;
export const BUY_BASE_PRICE = 60;
export const LOAN_DAYS = 7;
export const SPOOK_RACE_PENALTY = -10;
const DAY = 24;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(Number(v) || 0)));
const dayOf = (time) => Math.floor((Number(time) || 0) / DAY);
const dim = (special, key) => (special?.[key] == null ? 5 : Number(special[key]) || 0);

export function normalizeHorse(h) {
  const out = { ...h };
  for (const [k, [lo, hi]] of Object.entries(RANGE)) out[k] = clamp(h?.[k], lo, hi);
  if (!HORSE_TEMPERS.includes(out.性子)) out.性子 = "稳";
  const grudges = {};
  for (const [rider, n] of Object.entries(h?.grudges || {})) {
    const c = clamp(n, 0, GRUDGE_MAX);
    if (rider && c > 0) grudges[rider] = c;
  }
  out.grudges = grudges;
  return out;
}

// 同 key 永远生成同一匹马；band 是速度/耐力/胆气的取值区间。
export function rollHorse(key, source, [lo, hi], extra = {}) {
  const src = HORSE_SOURCES[source];
  if (!src) throw new Error(`未知坐骑来源：${source}`);
  const r = seededRand(0, `horse|${key}`);
  const pick = () => lo + Math.floor(r() * (hi - lo + 1));
  const coat = COATS[Math.floor(r() * COATS.length)];
  return normalizeHorse({
    id: `horse|${key}`,
    name: null,
    label: `${coat}${src.breed}`,
    source,
    origin: { npcId: src.npcId, npcName: src.npcName, district: src.district },
    速度: pick(), 耐力: pick(), 胆气: pick(),
    性子: HORSE_TEMPERS[Math.floor(r() * HORSE_TEMPERS.length)],
    伤病: 0, 心情: 60,
    grudges: {},
    ...extra,
  });
}

export const readStable = (varTree) => {
  const s = varTree?.世界?.马厩;
  return { horses: Array.isArray(s?.horses) ? s.horses : [], active: s?.active ?? null };
};

const fail = (reason) => ({ ok: false, reason });
const findHorse = (stable, id) => stable.horses.find((h) => h.id === id) || null;
const replaceHorse = (stable, horse) => ({ ...stable, horses: stable.horses.map((h) => (h.id === horse.id ? horse : h)) });
function addHorse(stable, horse) {
  if (findHorse(stable, horse.id)) return fail("这匹马已经在你马厩里了。");
  if (stable.horses.length >= STABLE_CAP) return fail(`马厩只拴得下 ${STABLE_CAP} 匹马。`);
  return { ok: true, horse, stable: { horses: [...stable.horses, horse], active: stable.active ?? horse.id } };
}

export const horsePrice = (h) => BUY_BASE_PRICE + h.速度 + h.耐力;

// 康巴马帮：兰措在场才能买，当日货源固定（同一天同一匹）。
export function buyHorse(stable, { time, money, sellerPresent }) {
  if (!sellerPresent) return fail(`得找${HORSE_SOURCES.马帮.npcName}才买得到马帮的马。`);
  const horse = rollHorse(`马帮|${dayOf(time)}`, "马帮", [40, 70]);
  const price = horsePrice(horse);
  if ((Number(money) || 0) < price) return fail(`银两不够（这匹${horse.label}要 ${price} 两）。`);
  const added = addHorse(stable, horse);
  return added.ok ? { ...added, price } : added;
}

// 驯野马：只在大草甸野地；每地每日一次。成功 = 身法×3+体魄×2+气运 + 骰(0~19) ≥ 30+性子难度+胆气/4。
export function tameWildHorse(stable, { time, roomName, special }) {
  if (!WILD_HORSE_ROOMS.includes(roomName)) return fail("这里没有野马群出没。");
  const day = dayOf(time);
  const horse = rollHorse(`驯野|${day}|${roomName}`, "驯野", [45, 85]);
  const dc = 30 + TEMPER_TAME_DC[horse.性子] + Math.floor(horse.胆气 / 4);
  const power = dim(special, "身法") * 3 + dim(special, "体魄") * 2 + dim(special, "气运");
  const roll = Math.floor(seededRand(day, `驯野判|${roomName}`)() * 20);
  const tamed = power + roll >= dc;
  const base = { ok: true, tamed, dc, power, roll, horse, attemptKey: `paoma_tame_${day}_${roomName}` };
  if (!tamed) return { ...base, stable };
  const added = addHorse(stable, horse);
  return added.ok ? { ...base, stable: added.stable } : added;
}

// 跑马山暂借：扎巴在场，每届一次，借期 7 天，到期由 expireLoans 收回。
export function borrowHorse(stable, { time, monthIndex, lenderPresent }) {
  if (!lenderPresent) return fail(`得找${HORSE_SOURCES.暂借.npcName}才借得到跑马山的马。`);
  const horse = rollHorse(`暂借|${monthIndex}`, "暂借", [50, 70], { loanUntil: (Number(time) || 0) + LOAN_DAYS * DAY });
  return addHorse(stable, horse);
}

export function expireLoans(stable, time) {
  const horses = stable.horses.filter((h) => h.loanUntil == null || h.loanUntil > time);
  if (horses.length === stable.horses.length) return stable;
  const active = horses.some((h) => h.id === stable.active) ? stable.active : horses[0]?.id ?? null;
  return { horses, active };
}

// 赛马夺魁彩头：每届一匹，马厩满了就领不到。
export function grantPrizeHorse(stable, { monthIndex }) {
  return addHorse(stable, rollHorse(`彩头|${monthIndex}`, "彩头", [60, 85]));
}

export function setActiveHorse(stable, horseId) {
  if (!findHorse(stable, horseId)) return fail("马厩里没有这匹马。");
  return { ok: true, stable: { ...stable, active: horseId } };
}

const inStable = (roomName) => STABLE_ROOMS.includes(roomName);

// 喂料：须在马厩、包里真有该草料、每马每日一顿；返回要扣掉的背包下标。
export function feedHorse(stable, horseId, { itemName, inv, time, roomName }) {
  if (!inStable(roomName)) return fail("得牵回马厩才好喂料。");
  const horse = findHorse(stable, horseId);
  if (!horse) return fail("马厩里没有这匹马。");
  const gain = HORSE_FEEDS[itemName];
  if (!gain) return fail(`${itemName || "这东西"}不是马吃的草料。`);
  const invIndex = (inv || []).findIndex((it) => it?.name === itemName);
  if (invIndex < 0) return fail(`包里没有${itemName}。`);
  const day = dayOf(time);
  if (horse.fedDay === day) return fail(`${horse.label}今天已经喂过了。`);
  const next = { ...horse, fedDay: day };
  for (const [k, v] of Object.entries(gain)) next[k] = horse[k] + v;
  const fed = normalizeHorse(next);
  return { ok: true, horse: fed, invIndex, stable: replaceHorse(stable, fed) };
}

// 歇蹄：伤病 -1、心情 +10，每马每日一次。
export function restHorse(stable, horseId, { time, roomName }) {
  if (!inStable(roomName)) return fail("得牵回马厩才好歇蹄。");
  const horse = findHorse(stable, horseId);
  if (!horse) return fail("马厩里没有这匹马。");
  const day = dayOf(time);
  if (horse.restDay === day) return fail(`${horse.label}今天已经歇过了。`);
  const rested = normalizeHorse({ ...horse, restDay: day, 伤病: horse.伤病 - 1, 心情: horse.心情 + 10 });
  return { ok: true, horse: rested, stable: replaceHorse(stable, rested) };
}

// 记仇：被某骑手使绊子摔过，记一笔（封顶 3），伤病 +1、心情 -10。
export function recordTrip(stable, horseId, riderName) {
  const horse = findHorse(stable, horseId);
  if (!horse) return fail("马厩里没有这匹马。");
  if (!riderName) return fail("没有使绊子的骑手。");
  const grudges = { ...horse.grudges, [riderName]: (horse.grudges[riderName] || 0) + 1 };
  const tripped = normalizeHorse({ ...horse, grudges, 伤病: horse.伤病 + 1, 心情: horse.心情 - 10 });
  return { ok: true, horse: tripped, stable: replaceHorse(stable, tripped) };
}

// 再遇仇家：概率 = 25×仇数 + 性子修正 − 胆气/5，夹在 5~95；无仇恒不惊。
export function spookCheck(horse, riderName, seedKey) {
  const count = horse?.grudges?.[riderName] || 0;
  if (!count) return { spooked: false, chance: 0, delta: 0 };
  const chance = clamp(25 * count + TEMPER_SPOOK[horse.性子] - Math.floor(horse.胆气 / 5), 5, 95);
  const spooked = seededRand(0, `spook|${horse.id}|${riderName}|${seedKey}`)() * 100 < chance;
  return { spooked, chance, delta: spooked ? SPOOK_RACE_PENALTY : 0 };
}

// 坐骑对赛马总分的加成，夹在 ±15；没有坐骑为 0。
export function mountRaceBonus(horse) {
  if (!horse) return 0;
  const raw = (horse.速度 - 50) / 5 + (horse.耐力 - 50) / 10 + (horse.心情 - 50) / 10 - horse.伤病 * 3;
  return clamp(raw, -15, 15);
}

export function activeHorse(stable, time) {
  const live = expireLoans(stable, time);
  return findHorse(live, live.active);
}

// PAOMA-4c 骑手坐骑：RACE_FIELD 真实骑手名下的马，同马厩马匹结构（六维/伤病/心情/记仇），
// 记在骑手名下（owner），不进玩家马厩；同骑手永远同一匹底马。
export const RIDER_HORSE_BREED = "川西走马";
const STYLE_TEMPER = { 抢先: "烈", 稳: "稳", 狡: "狡", 手黑: "烈" };
export function riderHorse(rider) {
  const r = seededRand(0, `horse|rider|${rider.npcId}`);
  const pick = () => 55 + Math.floor(r() * 21);
  const coat = COATS[Math.floor(r() * COATS.length)];
  return normalizeHorse({
    id: `horse|rider|${rider.npcId}`,
    name: null,
    label: `${coat}${RIDER_HORSE_BREED}`,
    source: "骑手",
    origin: { npcId: rider.npcId, npcName: rider.name, district: "后山平台" },
    owner: { npcId: rider.npcId, name: rider.name },
    速度: pick(), 耐力: pick(), 胆气: pick(),
    性子: STYLE_TEMPER[rider.style] || "稳",
    伤病: 0, 心情: 60,
    grudges: {},
  });
}
