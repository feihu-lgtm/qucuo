// 起灶统一 · 线 5（轨道 E）苏唐纯规则：
// 1. 小吃库 snackStore 掷骰定数规则（替代旧 busySnack 一日一道轮转）
// 2. 苏唐全包两路纯规则（好感 ≥ 40 解锁：路一「代劳备餐」/ 路二「指挥师兄练外功」）
// 3. 黄历（世界.黄历）40 天留存口径与当日收功落页
// 4. 点将明日（世界.驻灶.draft）苏唐线落账辅助
// 铁律：全部确定性纯函数，零 AI、零 UI、不碰其他轨道归属字段；失败/拒收零状态变化。
import { culinaryArtsView } from "./kitchenMartial.js";
import {
  ALMANAC_DAYS,
  ROUND_GUESTS,
  readAlmanac,
  readStove,
} from "./qizaoLedger.js";
import {
  ART_MAX,
  CULINARY_ART_KEYS,
  artFeedthrough,
  clampArt,
} from "./culinaryArts.js";
import { dishTasteFacts } from "./culinaryProfile.js";
import { isSuTangAvailable } from "../companion/companionAnimals.js";
import {
  SU_TANG_FULL_SERVICE_FAVOR,
  SU_TANG_MOODS,
  SU_TANG_SNACKS,
  suTangFullServiceUnlocked,
} from "../companion/suTangKitchen.js";
import { RECIPES, availableMaterials, isRecipeUnlocked } from "../economy/cooking.js";
import { cookLedgerOf } from "../economy/cookArt.js";
import { dayOfTime } from "../economy/pouch.js";
import { seededRand } from "../../../utils/seededRandom.js";

// ── 1. 小吃库 snackStore 掷骰定数规则 ───────────────────────────────────
// 单次备小吃掷 1d4 定数（1–4 份），落入 varTree.世界.驻灶.snackStore；
// 每样小吃上限 12 份，份数归零即删键，与 qizaoLedger.readStove 同口径。
export const SNACK_DICE_MIN = 1;
export const SNACK_DICE_MAX = 4;
export const SNACK_STORE_ITEM_CAP = 12;

const SNACK_BY_NAME = Object.freeze(
  Object.fromEntries(SU_TANG_SNACKS.map((s) => [s.name, s])),
);

const posInt = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);

export function isKnownSnack(name) {
  return typeof name === "string" && Object.hasOwn(SNACK_BY_NAME, name);
}

/**
 * 掷骰定数（1d4）：优先使用调用方注入的 rng（返回 [0, 1)），
 * 未注入时按游戏日序与小吃名/序号确定性播种，绝不裸调 Math.random。
 */
export function rollSnackYield({ rng, day = 0, snackName = "", seq = 0 } = {}) {
  const rand = typeof rng === "function"
    ? rng
    : seededRand(Number.isFinite(day) ? Math.floor(day) : 0, `snack:${snackName}:${seq}`);
  const raw = Number(rand());
  const clamped = Number.isFinite(raw) ? Math.max(0, Math.min(0.999999999, raw)) : 0;
  const span = SNACK_DICE_MAX - SNACK_DICE_MIN + 1;
  const roll = SNACK_DICE_MIN + Math.floor(clamped * span);
  return { roll, count: roll };
}

/** 往小吃库补入份数（纯函数，单样封顶 SNACK_STORE_ITEM_CAP） */
export function addSnackToStore(snackStore, snackName, count) {
  const base = snackStore && typeof snackStore === "object" && !Array.isArray(snackStore) ? snackStore : {};
  const add = posInt(count);
  if (!isKnownSnack(snackName) || add <= 0) return { ...base };
  const cur = posInt(base[snackName]);
  const nextCount = Math.min(SNACK_STORE_ITEM_CAP, cur + add);
  return { ...base, [snackName]: nextCount };
}

/** 从小吃库取出份数（纯函数，份数不足零状态变化，归零删键） */
export function takeSnackFromStore(snackStore, snackName, count = 1) {
  const base = snackStore && typeof snackStore === "object" && !Array.isArray(snackStore) ? snackStore : {};
  const need = posInt(count);
  if (!isKnownSnack(snackName) || need <= 0) {
    return { ok: false, reason: "invalid_snack", snackStore: { ...base } };
  }
  const cur = posInt(base[snackName]);
  if (cur < need) {
    return { ok: false, reason: "insufficient_snack", snackStore: { ...base } };
  }
  const next = { ...base };
  const left = cur - need;
  if (left > 0) next[snackName] = left;
  else delete next[snackName];
  return { ok: true, taken: need, remaining: left, snackStore: next };
}

/** 小吃库总份数 */
export function snackStoreTotal(snackStore) {
  if (!snackStore || typeof snackStore !== "object" || Array.isArray(snackStore)) return 0;
  return Object.values(snackStore).reduce((sum, n) => sum + posInt(n), 0);
}

/** 仅写 世界.驻灶.snackStore，绝不碰其他轨道字段 */
export function writeSnackStore(varTree, nextSnackStore) {
  const world = varTree?.世界 && typeof varTree.世界 === "object" ? varTree.世界 : {};
  const stove = world.驻灶 && typeof world.驻灶 === "object" ? world.驻灶 : {};
  const cleaned = Object.fromEntries(
    Object.entries(nextSnackStore && typeof nextSnackStore === "object" ? nextSnackStore : {})
      .filter(([k, n]) => isKnownSnack(k) && posInt(n) > 0)
      .map(([k, n]) => [k, Math.min(SNACK_STORE_ITEM_CAP, posInt(n))]),
  );
  return {
    ...(varTree && typeof varTree === "object" ? varTree : {}),
    世界: {
      ...world,
      驻灶: {
        ...stove,
        snackStore: cleaned,
      },
    },
  };
}

/**
 * 苏唐备小吃入库（纯规则）：
 * - 苏唐须在队（解锁且未派守别处）；
 * - 指定小吃名须在 SU_TANG_SNACKS 名录中（未指定则按同一种子确定性抽选）；
 * - 掷骰定数（1–4 份）入 snackStore，超单样上限截断，已满拒绝。
 */
export function prepareSuTangSnack(state, { snackName, rng, seq = 0 } = {}) {
  if (!isSuTangAvailable(state?.companionState)) {
    return { ok: false, reason: "sutang_unavailable" };
  }
  const day = dayOfTime(state?.time);
  let targetName = snackName;
  if (targetName === undefined || targetName === null || targetName === "") {
    const pickRng = typeof rng === "function" ? rng : seededRand(day, `snackPick:${seq}`);
    const raw = Number(pickRng());
    const idx = Math.floor((Number.isFinite(raw) ? Math.max(0, Math.min(0.999999999, raw)) : 0) * SU_TANG_SNACKS.length);
    targetName = SU_TANG_SNACKS[idx].name;
  }
  if (!isKnownSnack(targetName)) {
    return { ok: false, reason: "unknown_snack" };
  }
  const currentStore = readStove(state?.varTree).snackStore;
  const cur = posInt(currentStore[targetName]);
  if (cur >= SNACK_STORE_ITEM_CAP) {
    return { ok: false, reason: "snack_store_full", snack: SNACK_BY_NAME[targetName], total: cur };
  }
  const { roll } = rollSnackYield({ rng, day, snackName: targetName, seq });
  const nextStore = addSnackToStore(currentStore, targetName, roll);
  const added = posInt(nextStore[targetName]) - cur;
  return {
    ok: true,
    snack: SNACK_BY_NAME[targetName],
    rolled: roll,
    added,
    total: posInt(nextStore[targetName]),
    snackStore: nextStore,
    writeVarTree: (prev) => writeSnackStore(prev, nextStore),
  };
}

// ── 2. 苏唐全包两路纯规则 ───────────────────────────────────────────────
// 好感 ≥ 40 解锁，且苏唐在队：
//   路一 prep  ：看库存代劳备餐（按已解锁配方挑料够的菜，扣背包材料，返回菜品清单与新背包，不直接越界写 dishStore）
//   路二 train ：指挥师兄练外功（厨中十路外艺，不含内功；指定或自动挑最弱一艺，含 20 整档反哺计算）
export const SU_TANG_FULL_SERVICE_ROUTES = Object.freeze(["prep", "train"]);
export const SU_TANG_FULL_SERVICE_DISH_SCORE = 65;
export const SU_TANG_FULL_SERVICE_DEFAULT_MAX_DISHES = 3;
export const SU_TANG_FULL_SERVICE_HOURS = 4;
export const SU_TANG_TRAIN_GAIN = 3;
export const SU_TANG_TRAIN_FAVOR_THRESHOLD = 80;
export const SU_TANG_TRAIN_FAVOR_BONUS = 1;
export const SU_TANG_TRAIN_HOURS = 2;
export const EXTERNAL_CULINARY_ARTS = Object.freeze(
  CULINARY_ART_KEYS.filter((k) => k !== "内功"),
);

export function suTangFullServiceGate(state) {
  const cs = state?.companionState;
  if (!isSuTangAvailable(cs)) {
    return { ok: false, reason: "sutang_unavailable" };
  }
  const rawFavor = Number(state?.varTree?.角色?.苏唐?.好感度);
  const favor = Number.isFinite(rawFavor) ? rawFavor : 0;
  if (!suTangFullServiceUnlocked(cs, favor)) {
    return { ok: false, reason: "favor_too_low", required: SU_TANG_FULL_SERVICE_FAVOR, favor };
  }
  return { ok: true, favor };
}

function removeMaterialsFromInv(inv, materials) {
  const next = [...(Array.isArray(inv) ? inv : [])];
  for (const m of materials) {
    const idx = next.findIndex((it) => (typeof it === "object" ? it?.name : it) === m);
    if (idx >= 0) next.splice(idx, 1);
  }
  return next;
}

/** 路一：代劳备餐（纯计算，不直接写做菜线的 dishStore） */
export function resolveFullServicePrep(state, { maxDishes = SU_TANG_FULL_SERVICE_DEFAULT_MAX_DISHES, strict = false } = {}) {
  const gate = suTangFullServiceGate(state);
  if (!gate.ok) return gate;
  const limit = Math.max(1, posInt(maxDishes) || SU_TANG_FULL_SERVICE_DEFAULT_MAX_DISHES);
  const inv = Array.isArray(state?.inv) ? state.inv : [];
  const unlockedRecipes = cookLedgerOf(state).unlockedRecipes || [];
  const have = new Map(availableMaterials(inv).map((m) => [m.name, m.count]));
  const dishes = [];
  const consumedMaterials = [];

  for (const r of RECIPES) {
    if (dishes.length >= limit) break;
    if (!isRecipeUnlocked(r, unlockedRecipes)) continue;
    const need = {};
    for (const m of r.materials) need[m] = (need[m] || 0) + 1;
    if (!Object.entries(need).every(([m, c]) => (have.get(m) || 0) >= c)) continue;
    const probe = { name: r.name, materials: [...r.materials], techniqueId: r.technique, flavorId: null };
    if (strict && (dishTasteFacts(probe).meat || dishTasteFacts(probe).alcohol)) continue;
    for (const [m, c] of Object.entries(need)) have.set(m, have.get(m) - c);
    consumedMaterials.push(...r.materials);
    dishes.push({
      name: r.name,
      materials: [...r.materials],
      techniqueId: r.technique,
      flavorId: null,
      cookwareId: null,
      base: SU_TANG_FULL_SERVICE_DISH_SCORE,
      parts: null,
      menuDesc: null,
      by: "苏唐",
      portions: 1,
    });
  }

  if (!dishes.length) {
    return { ok: false, reason: "insufficient_materials" };
  }
  return {
    ok: true,
    route: "prep",
    dishes,
    consumedMaterials,
    nextInv: removeMaterialsFromInv(inv, consumedMaterials),
    hours: SU_TANG_FULL_SERVICE_HOURS,
  };
}

/** 路二：指挥师兄练外功（纯计算，覆盖厨中十路外艺，不含内功） */
export function resolveFullServiceTrain(state, { artKey } = {}) {
  const gate = suTangFullServiceGate(state);
  if (!gate.ok) return gate;
  const arts = culinaryArtsView(state); // PR C1：十八功开启后按十八功折算
  let targetArt = artKey;
  if (targetArt !== undefined && targetArt !== null && targetArt !== "") {
    if (!EXTERNAL_CULINARY_ARTS.includes(targetArt)) {
      return { ok: false, reason: "invalid_external_art" };
    }
  } else {
    // 未指定时自动挑当前最弱的一路外功（同分按名录顺序确定性取先）
    targetArt = EXTERNAL_CULINARY_ARTS.reduce((best, k) => (arts[k] < arts[best] ? k : best), EXTERNAL_CULINARY_ARTS[0]);
  }
  const before = clampArt(arts[targetArt]);
  if (before >= ART_MAX) {
    return { ok: false, reason: "art_maxed", artKey: targetArt, before };
  }
  const delta = SU_TANG_TRAIN_GAIN + (gate.favor >= SU_TANG_TRAIN_FAVOR_THRESHOLD ? SU_TANG_TRAIN_FAVOR_BONUS : 0);
  const after = clampArt(before + delta);
  const feedthrough = artFeedthrough(targetArt, before, after);
  return {
    ok: true,
    route: "train",
    artKey: targetArt,
    before,
    after,
    gain: after - before,
    feedthrough,
    hours: SU_TANG_TRAIN_HOURS,
  };
}

/** 苏唐全包统一入口：分流 prep（代劳备餐）与 train（指挥练外功）两路 */
export function resolveSuTangFullService(state, { route, ...opts } = {}) {
  if (route === "prep") return resolveFullServicePrep(state, opts);
  if (route === "train") return resolveFullServiceTrain(state, opts);
  return { ok: false, reason: "unknown_route" };
}

// ── 3. 黄历（世界.黄历）40 天留存口径 ──────────────────────────────────
const nonNegInt = (v) => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);

export function normalizeAlmanacPage(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  if (!Number.isFinite(raw.day) || raw.day < 0) return null;
  const day = Math.floor(raw.day);
  const mood = SU_TANG_MOODS.includes(raw.mood) ? raw.mood : "开心";
  const fullService = SU_TANG_FULL_SERVICE_ROUTES.includes(raw.fullService) ? raw.fullService : null;
  const dishes = Array.isArray(raw.dishes) ? raw.dishes.filter((d) => typeof d === "string" && d) : [];
  return {
    day,
    venueId: typeof raw.venueId === "string" && raw.venueId ? raw.venueId : null,
    served: nonNegInt(raw.served),
    revenue: nonNegInt(raw.revenue),
    dishes,
    snacksUsed: nonNegInt(raw.snacksUsed),
    fullService,
    mood,
    note: typeof raw.note === "string" && raw.note ? raw.note : null,
  };
}

/**
 * 黄历 40 天留存口径（纯函数）：
 * - 丢弃非法页，按 day 升序排列，同日合并去重（保留靠后/最新口径）；
 * - 以 anchorDay（显式 currentDay 或页中最大 day）为基准，只留 [anchorDay - ALMANAC_DAYS + 1, anchorDay] 窗口内的页，
 *   并硬截断至多 ALMANAC_DAYS（40）页。
 */
export function pruneAlmanacPages(pages, currentDay = null) {
  const byDay = new Map();
  for (const raw of Array.isArray(pages) ? pages : []) {
    const page = normalizeAlmanacPage(raw);
    if (!page) continue;
    byDay.set(page.day, page);
  }
  const sorted = [...byDay.values()].sort((a, b) => a.day - b.day);
  if (!sorted.length) return [];
  const latestDay = sorted[sorted.length - 1].day;
  const anchorDay = Number.isFinite(currentDay) && currentDay >= 0
    ? Math.max(Math.floor(currentDay), latestDay)
    : latestDay;
  const cutoff = anchorDay - ALMANAC_DAYS + 1;
  return sorted.filter((p) => p.day >= cutoff).slice(-ALMANAC_DAYS);
}

/**
 * 收功落黄历一页（纯函数，只写 世界.黄历）：
 * 同日重复落页做累加合并（一天一页），并执行 40 天留存裁剪。
 */
export function recordAlmanacPage(varTree, pageInput) {
  const incoming = normalizeAlmanacPage(pageInput);
  if (!incoming) return varTree;
  const existing = readAlmanac(varTree).pages.map(normalizeAlmanacPage).filter(Boolean);
  const prevSameDay = existing.find((p) => p.day === incoming.day) || null;
  const merged = prevSameDay
    ? {
        day: incoming.day,
        venueId: incoming.venueId || prevSameDay.venueId,
        served: prevSameDay.served + incoming.served,
        revenue: prevSameDay.revenue + incoming.revenue,
        dishes: [...new Set([...prevSameDay.dishes, ...incoming.dishes])],
        snacksUsed: prevSameDay.snacksUsed + incoming.snacksUsed,
        fullService: incoming.fullService || prevSameDay.fullService,
        mood: pageInput?.mood && SU_TANG_MOODS.includes(pageInput.mood) ? pageInput.mood : prevSameDay.mood,
        note: incoming.note || prevSameDay.note,
      }
    : incoming;
  const nextPages = pruneAlmanacPages([...existing.filter((p) => p.day !== incoming.day), merged], incoming.day);
  const world = varTree?.世界 && typeof varTree.世界 === "object" ? varTree.世界 : {};
  return {
    ...(varTree && typeof varTree === "object" ? varTree : {}),
    世界: {
      ...world,
      黄历: { pages: nextPages },
    },
  };
}

/** 黄历聚合摘要（纯函数，供后续黄历面板/门面读） */
export function almanacSummary(pages) {
  const clean = pruneAlmanacPages(pages);
  return clean.reduce(
    (acc, p) => ({
      days: acc.days + 1,
      totalServed: acc.totalServed + p.served,
      totalRevenue: acc.totalRevenue + p.revenue,
      totalSnacksUsed: acc.totalSnacksUsed + p.snacksUsed,
      latestDay: p.day,
    }),
    { days: 0, totalServed: 0, totalRevenue: 0, totalSnacksUsed: 0, latestDay: null },
  );
}

// ── 4. 点将明日（世界.驻灶.draft / draftDay，归属苏唐线）────────────────
export function updateSuTangDraft(varTree, { names = [], day = null } = {}) {
  const unique = [...new Set((Array.isArray(names) ? names : []).filter((n) => typeof n === "string" && n))]
    .slice(0, ROUND_GUESTS);
  const draftDay = Number.isFinite(day) ? Math.floor(day) : null;
  const world = varTree?.世界 && typeof varTree.世界 === "object" ? varTree.世界 : {};
  const stove = world.驻灶 && typeof world.驻灶 === "object" ? world.驻灶 : {};
  return {
    ...(varTree && typeof varTree === "object" ? varTree : {}),
    世界: {
      ...world,
      驻灶: {
        ...stove,
        draft: unique,
        draftDay,
      },
    },
  };
}
