// COOK-9a 自动化食业网：徒弟（真实 NPC）、分号（真实饭馆房间）、每日净流水与账房。
// 全是纯函数：数值按「日序 × 店名」种子确定性算死，零 AI；落账由 features 经 applyResult 写 varTree.世界.食业（ai:false）。
// 只读既有烹饪账（RECIPES / 灶艺.privateRecipes / COOKWARE），不改 cooking.js、culinaryArts.js、cookAlchemy.js。
import { seededRand } from "../../../utils/seededRandom.js";
import { COOKWARE, RECIPES, isRecipeUnlocked } from "../economy/cooking.js";

export const APPRENTICE_CAP = 6;
export const SHOP_CAP = 4;
export const RECRUIT_FAVOR_MIN = 40;
export const GRADUATE_MIN = Object.freeze({ 厨艺: 60, 掌柜: 50 });
export const APPRENTICE_DIM_MAX = 100;
export const SHOP_NET_MIN = 5;
export const SHOP_NET_MAX = 40;
export const NETWORK_DAILY_CAP = 120;
export const TILL_DAYS = 15;
export const TILL_MAX = 600;
export const BACKFILL_DAYS_CAP = 30;
export const ARREARS_HELP_DAYS = 3;
export const SHOP_POTS_MIN = 1;
export const SHOP_POTS_MAX = 2;
export const SHOP_DISHES = 3;
export const HELPERS_MIN = 1;
export const HELPERS_MAX = 4;
export const HELPER_WAGE = 1;
export const GUARD_COURAGE = 60;
export const GUARD_WAGE = 1;
export const FOOD_COST_RATE = 0.45;
export const SNOW_COST_MULT = 1.3;
// 势力声誉：交恶以下断供（当日无客流、只扣租），友善以上进价降一成。
export const CUTOFF_REP_BELOW = -19;
export const FRIENDLY_REP_MIN = 15;
export const FRIENDLY_COST_MULT = 0.9;
// COOK-9b：每 7 日账房划入永盛钱庄；风控事件每店每周至多一桩、飞鸽每店 7 日至多一封；同伴代厨料仓。
export const REMIT_DAYS = 7;
export const LETTER_COOLDOWN_DAYS = 7;
export const INCIDENT_DAYS = 7;
export const INCIDENT_CHANCE = 0.3;
export const SELF_RESOLVE_MIN = 60;
export const REPLY_RESOLVE_MIN = 10;
export const PANTRY_MAX = 300;
export const DELEGATE_FAVOR_MIN = 40;
export const INCIDENTS = Object.freeze({
  挖角: Object.freeze({ traffic: 0.75, rent: 1, cost: 1 }),
  加征: Object.freeze({ traffic: 1, rent: 1.5, cost: 1 }),
  奇闻: Object.freeze({ traffic: 0.7, rent: 1, cost: 1 }),
  怪料: Object.freeze({ traffic: 1, rent: 1, cost: 1.25 }),
});
export const INCIDENT_KINDS = Object.freeze(Object.keys(INCIDENTS));
export const TRAIN_GAIN = Object.freeze({ 观摩: { 厨艺: 3, 掌柜: 1 }, 抄本: { 厨艺: 5, 掌柜: 2 } });

// 分号候选：设计稿七处据点的真实饭馆房间（district = 据点名，room = 内房名）。溪边小屋是总号，不在此列。
export const SHOP_SITES = Object.freeze([
  { key: "jinguan", district: "锦官城", room: "醉仙楼", capital: 1200, rent: 12, traffic: 40, price: 1.2, techs: ["炒", "炖"] },
  { key: "tiandu", district: "天都镇", room: "百花楼·前厅酒肆", capital: 800, rent: 8, traffic: 32, price: 1.0, techs: ["炖", "蒸"] },
  { key: "dajianlu", district: "打箭炉", room: "牦牛骨汤馆", capital: 700, rent: 7, traffic: 28, price: 1.0, techs: ["烤", "炖"] },
  { key: "yajiang", district: "雅江", room: "青衣楼", capital: 600, rent: 6, traffic: 26, price: 0.9, techs: ["蒸", "炒"] },
  { key: "lamamiao", district: "喇嘛庙", room: "素斋", capital: 500, rent: 4, traffic: 22, price: 0.8, techs: ["蒸", "炖"], meatless: true },
  { key: "fenfengdu", district: "焚风渡", room: "烈火铜锅肆", capital: 600, rent: 6, traffic: 24, price: 1.0, techs: ["烤"] },
  { key: "yuding", district: "鱼定村", room: "老孙饭馆", capital: 300, rent: 2, traffic: 18, price: 0.6, techs: ["炖"] },
].map((s) => Object.freeze(s)));
export const SHOP_SITE_BY_KEY = Object.freeze(Object.fromEntries(SHOP_SITES.map((s) => [s.key, s])));

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);
export const dayOfTime = (time) => Math.floor((Number(time) || 0) / 24);

// —— 账本读取（旧档无字段兜底）——
export function readFoodNetwork(varTree) {
  const raw = varTree?.世界?.食业;
  return {
    apprentices: isObj(raw?.apprentices) ? raw.apprentices : {},
    shops: isObj(raw?.shops) ? raw.shops : {},
    pantry: Math.max(0, Math.floor(Number(raw?.pantry) || 0)),
    lastRemitWeek: Number.isFinite(raw?.lastRemitWeek) ? raw.lastRemitWeek : null,
  };
}

export const siteAt = (district, room) => SHOP_SITES.find((s) => s.district === district && s.room === room) || null;

// —— 徒弟 ——
// 三维初值按 npcId 种子确定性派生：同一人每档都一样。
export function seedApprenticeDims(npcId) {
  const r = seededRand(0, `cook9Apprentice|${npcId}`);
  return { 厨艺: 20 + Math.floor(r() * 21), 掌柜: 15 + Math.floor(r() * 21), 胆气: 10 + Math.floor(r() * 41) };
}

export const isGraduated = (a) => !!a && a.厨艺 >= GRADUATE_MIN.厨艺 && a.掌柜 >= GRADUATE_MIN.掌柜;

export function trainApprentice(a, mode) {
  const gain = TRAIN_GAIN[mode];
  if (!a || !gain) return a;
  return {
    ...a,
    厨艺: clamp(a.厨艺 + gain.厨艺, 0, APPRENTICE_DIM_MAX),
    掌柜: clamp(a.掌柜 + gain.掌柜, 0, APPRENTICE_DIM_MAX),
  };
}

export const managerShopOf = (net, npcId) => Object.keys(net.shops).find((k) => net.shops[k]?.managerId === npcId) || null;

// —— 菜单与锅 ——
const MEAT_RE = /肉|鱼|鸡|羊|猪|牛|腱|鸭|兔|蛋|虾|蟹|骨|腿|排|肝|肚|血/;
const COOKWARE_NAMES = new Set(COOKWARE.filter((c) => !c.default && !c.brewOnly).map((c) => c.name));
export const isShopPot = (name) => COOKWARE_NAMES.has(name);

// 菜单只认既有菜谱与本人私房谱（只读）；返回 { name, technique, materials } 或 null。
export function menuDishOf(name, privateRecipes = [], unlockedRecipes = []) {
  const r = RECIPES.find((x) => x.name === name && isRecipeUnlocked(x, unlockedRecipes));
  if (r) return { name: r.name, technique: r.technique, materials: r.materials || [], private: false };
  const p = (privateRecipes || []).find((x) => x?.name === name);
  if (p) {
    // 私房谱条目只存指纹「技法|味型|料+料」，材料从指纹读回（只读，不改谱）。
    const parts = String(p.fingerprint || "").split("|");
    const materials = parts[2] ? parts[2].split("+").filter(Boolean) : [];
    return { name: p.name, technique: p.techniqueId || parts[0] || null, materials, private: true };
  }
  return null;
}
export const isMeatDish = (dish) => (dish?.materials || []).some((m) => MEAT_RE.test(m)) || MEAT_RE.test(dish?.name || "");

// —— 每日结算 ——
// 伙计：客流 ×（掌柜/100）定人数，1–4 名，不建 NPC 实体、只记人数。
export const helpersFor = (customers, manager) =>
  clamp(Math.round((customers / 12) * (0.6 + (manager?.掌柜 || 0) / 100)), HELPERS_MIN, HELPERS_MAX);

const menuBonus = (site, dishes) => 1 + 0.1 * dishes.filter((d) => d && site.techs.includes(d.technique)).length
  + 0.05 * dishes.filter((d) => d?.private).length;

const clampNet = (raw) => (raw > 0 ? clamp(raw, SHOP_NET_MIN, SHOP_NET_MAX) : raw);

// 风控事件生效窗：未化解（open）且在起事后 7 日内。
export function activeIncident(shop, day) {
  const inc = shop?.incident;
  if (!inc || inc.status !== "open" || !INCIDENTS[inc.kind]) return null;
  return day >= inc.day && day < inc.day + INCIDENT_DAYS ? inc : null;
}

// 单店单日净流水（未经全网上限）。ctx: { repValue, snow }。
export function shopDayNet(shop, site, manager, day, ctx = {}) {
  const rep = Number(ctx.repValue) || 0;
  const pots = Array.isArray(shop?.pots) ? shop.pots.length : 0;
  if (rep < CUTOFF_REP_BELOW) {
    return { net: -site.rent, customers: 0, helpers: HELPERS_MIN, cutoff: true };
  }
  const inc = activeIncident(shop, day);
  const fx = inc ? INCIDENTS[inc.kind] : { traffic: 1, rent: 1, cost: 1 };
  const r = seededRand(day, `cook9Shop|${site.key}`);
  const customers = Math.round(site.traffic * fx.traffic * (0.8 + 0.4 * r()) * (1 + (manager?.掌柜 || 0) / 200));
  const helpers = helpersFor(customers, manager);
  const dishes = (shop?.dishes || []).map((d) => (typeof d === "object" ? d : null));
  const price = site.price * (1 + (manager?.厨艺 || 0) / 200) * (1 + 0.05 * pots) * menuBonus(site, dishes);
  const revenue = customers * price;
  const costMult = (ctx.snow ? SNOW_COST_MULT : 1) * (rep >= FRIENDLY_REP_MIN ? FRIENDLY_COST_MULT : 1);
  const wages = helpers * HELPER_WAGE + ((manager?.胆气 || 0) >= GUARD_COURAGE ? GUARD_WAGE : 0);
  const foodCost = Math.floor(revenue * FOOD_COST_RATE * costMult * fx.cost);
  const raw = Math.floor(revenue - foodCost - wages - Math.ceil(site.rent * fx.rent));
  return { net: clampNet(raw), raw, foodCost, customers, helpers, cutoff: false };
}

// 四店正流水合计超 120：各店保底 5 两，只按比例向下取整压缩保底以上部分（亏损不压）。
export function capNetworkDay(nets) {
  const gains = Object.values(nets).filter((n) => n > 0);
  const positive = gains.reduce((a, b) => a + b, 0);
  if (positive <= NETWORK_DAILY_CAP) return { ...nets };
  const floor = gains.length * SHOP_NET_MIN;
  const ratio = Math.max(0, NETWORK_DAILY_CAP - floor) / (positive - floor);
  const out = {};
  for (const [k, n] of Object.entries(nets)) out[k] = n > 0 ? SHOP_NET_MIN + Math.floor((n - SHOP_NET_MIN) * ratio) : n;
  return out;
}

// 账房上限：15 日单店日上限、封顶 600 两。
export const tillCap = () => Math.min(TILL_MAX, TILL_DAYS * SHOP_NET_MAX);

// 一日净流水落账房：先还欠租再入账房；亏损先扣账房，扣不动记欠租。两项永不为负。
export function applyDayToTill(shop, net) {
  let till = Math.max(0, Number(shop.till) || 0);
  let arrears = Math.max(0, Number(shop.arrears) || 0);
  let arrearsDays = Math.max(0, Number(shop.arrearsDays) || 0);
  if (net >= 0) {
    const repay = Math.min(arrears, net);
    arrears -= repay;
    till = Math.min(tillCap(), till + (net - repay));
    if (arrears === 0) arrearsDays = 0;
  } else {
    const loss = -net;
    const fromTill = Math.min(till, loss);
    till -= fromTill;
    const short = loss - fromTill;
    if (short > 0) { arrears += short; arrearsDays += 1; } else if (arrears === 0) arrearsDays = 0;
  }
  return { ...shop, till, arrears, arrearsDays, needsHelp: arrearsDays >= ARREARS_HELP_DAYS };
}

// 全网结算：(shop.lastSettledDay, today-1] 逐日补算，按日幂等；超过 30 日的更早欠账日直接截断不补。
// ctxOf(siteKey) → { repValue, snow }（取结算时局势，确定性）。
export function settleNetwork(net, today, ctxOf = () => ({})) {
  const target = today - 1;
  const shops = { ...net.shops };
  const keys = Object.keys(shops).filter((k) => SHOP_SITE_BY_KEY[k]).sort();
  const pending = keys.filter((k) => Number.isFinite(shops[k]?.lastSettledDay) && shops[k].lastSettledDay < target);
  if (!pending.length) return { net, settledDays: 0, changed: false };
  const earliest = Math.max(Math.min(...pending.map((k) => shops[k].lastSettledDay)) + 1, target - BACKFILL_DAYS_CAP + 1);
  let settledDays = 0;
  let pantry = net.pantry || 0;
  for (let day = earliest; day <= target; day += 1) {
    const raw = {};
    for (const k of keys) {
      const shop = shops[k];
      if (!(shop.lastSettledDay < day)) continue;
      const d = shopDayNet(shop, SHOP_SITE_BY_KEY[k], net.apprentices[shop.managerId], day, ctxOf(k));
      // 同伴代厨料仓先垫食材钱，只垫到单店上限为止，料仓永不为负。
      const covered = d.cutoff ? 0 : Math.max(0, Math.min(pantry, d.foodCost || 0, SHOP_NET_MAX - d.raw));
      pantry -= covered;
      raw[k] = covered ? clampNet(d.raw + covered) : d.net;
    }
    if (!Object.keys(raw).length) continue;
    const capped = capNetworkDay(raw);
    for (const [k, n] of Object.entries(capped)) shops[k] = { ...applyDayToTill(shops[k], n), lastSettledDay: day };
    settledDays += 1;
  }
  for (const k of pending) shops[k] = { ...shops[k], lastSettledDay: target };
  return { net: { ...net, shops, pantry }, settledDays, changed: true };
}

// 每 7 日（按周序幂等）把各店账房全数划入钱庄；首次见账只立周序不划。跳多周也只划一次（账房本就封顶、补算已截 30 日）。
export const weekOfDay = (day) => Math.floor(day / REMIT_DAYS);
export function remitTills(net, today) {
  const week = weekOfDay(today);
  if (net.lastRemitWeek === week) return { net, amount: 0, changed: false };
  if (net.lastRemitWeek == null || net.lastRemitWeek > week) return { net: { ...net, lastRemitWeek: week }, amount: 0, changed: true };
  const shops = {};
  let amount = 0;
  for (const [k, shop] of Object.entries(net.shops)) {
    const till = Math.max(0, Math.floor(Number(shop?.till) || 0));
    amount += till;
    shops[k] = till ? { ...shop, till: 0 } : shop;
  }
  return { net: { ...net, shops, lastRemitWeek: week }, amount, changed: true };
}

// 风控：每店每周至多起一桩（周序 × 店名种子），胆气+掌柜够高当场自解。
export function rollIncident(site, manager, today) {
  const week = weekOfDay(today);
  const r = seededRand(week, `cook9Incident|${site.key}`);
  if (r() >= INCIDENT_CHANCE) return null;
  const kind = INCIDENT_KINDS[Math.floor(r() * INCIDENT_KINDS.length)];
  const score = ((manager?.胆气 || 0) + (manager?.掌柜 || 0)) / 2 + Math.floor(r() * 21);
  return { kind, day: today, week, status: score >= SELF_RESOLVE_MIN ? "self" : "open" };
}

// 玩家回信出主意：智谋（悟性）或魅力取高者 + 种子 0–5，过线即化解。
export function replyResolves(incident, siteKey, special = {}) {
  const r = seededRand(incident?.day || 0, `cook9Reply|${siteKey}`);
  const stat = Math.max(Number(special.悟性) || 0, Number(special.魅力) || 0);
  return stat + Math.floor(r() * 6) >= REPLY_RESOLVE_MIN;
}

// 每店飞鸽急报：新起风控或连欠 3 日求援（同一欠租段只报一次），每店 7 日至多一封。
export function planShopAlerts(net, today) {
  const shops = { ...net.shops };
  const alerts = [];
  for (const k of Object.keys(shops).sort()) {
    const site = SHOP_SITE_BY_KEY[k];
    if (!site) continue;
    let shop = shops[k];
    if (!(shop.arrearsDays > 0) && shop.helpLettered) shop = { ...shop, helpLettered: false };
    let fresh = null;
    if (shop.lastIncidentWeek !== weekOfDay(today)) {
      fresh = rollIncident(site, net.apprentices[shop.managerId], today);
      shop = { ...shop, lastIncidentWeek: weekOfDay(today), ...(fresh ? { incident: fresh } : {}) };
    }
    const canWrite = !Number.isFinite(shop.lastLetterDay) || today - shop.lastLetterDay >= LETTER_COOLDOWN_DAYS;
    // 冷却期内起的事不丢：未报过、仍在 7 日风波内的风控，冷却一过即补报。
    const inc = shop.incident;
    const unsent = inc && !inc.alerted && !inc.letterId && (inc.status === "open" || inc.status === "self")
      && today >= inc.day && today < inc.day + INCIDENT_DAYS;
    const kind = unsent ? inc.kind : (shop.needsHelp && !shop.helpLettered ? "求援" : null);
    if (kind && canWrite) {
      alerts.push({ shopKey: k, kind, selfResolved: unsent && inc.status === "self", arrears: shop.arrears || 0 });
      shop = { ...shop, lastLetterDay: today, ...(unsent ? { incident: { ...inc, alerted: true } } : { helpLettered: true }) };
    }
    shops[k] = shop;
  }
  return { net: { ...net, shops }, alerts };
}
