// COOK-7/8 可玩界面「灶事簿」只读视图（设计稿_烹饪系统 §酒窖/食材袋/请厨差事；夜色精修）。
// UI 不直连 domain/rules，经这里转一手；判门原因全取后端 probe，数值全取后端同一函数，只读不写。
//   溪边酒窖：CELLAR_RECIPES 18 配方、dueDayOf 内功催酿、harvestQualityOf 逾期降质/酸败、苏唐看坛闸
//   食材袋：freshnessOf 单件新鲜度（新鲜/不新鲜/馊了），馊料双出口（compostSpoiled 沤肥 / 下锅炼黑暗料理）
//   余味定星：readYuweiStars 星账 + composeGrandLines/yuweiGrandVerdict 今日一席四线预估
//   请厨差事：errandBoard / errandDishes / probeErrand*；围炉夜话：probeFireside 与 firesideLedgerOf
import {
  CELLAR_RECIPES, DISTILLER_ITEM, NEIGONG_INSTANT_RICEWINE, OVERDUE_DEGRADE_DAYS, OVERDUE_SPOIL_DAYS,
  atCellar, cellarOf, dueDayOf, harvestQualityOf, hasDistiller, neigongOf, probeCellarDown, probeCellarUp, recipeOf,
} from "../domain/rules/kitchen/cellarBrewing.js";
import { suTangTendsCellar, suTangFullServiceUnlocked } from "../domain/rules/companion/suTangKitchen.js";
import { isSuTangAvailable } from "../domain/rules/companion/companionAnimals.js";
import { dayOfTime, freshnessOf, pouchView } from "../domain/rules/economy/pouch.js";
import { atCreeksideHome, compostLedgerOf } from "../domain/rules/economy/spoilage.js";
import { cookLedgerOf } from "../domain/rules/economy/cookArt.js";
import { PIN_TIERS, readYuweiStars } from "../domain/rules/kitchen/chefRoster.js";
import { composeGrandLines, yuweiGrandVerdict } from "../domain/rules/kitchen/yuweiPin.js";
import {
  ERRAND_DISHES, ZAOWANG_FLAG, ZAOWANG_REP_MULT,
  errandBoard, errandDeliverCopy, errandDishes, errandOrderCopy, errandPayout, errandRewardCopy,
  makeErrandServeDestination, pickWineIndex, publisherByKey,
} from "../domain/rules/kitchen/chefErrand.js";
import { dishStoreView } from "./kitchen/dishView.js";
import { availableWinesView } from "./kitchen/serveView.js";
import { liveActive, probeErrandDeliver, probeErrandReport, probeErrandTake } from "../features/buildings/chefErrand.js";
import { firesideLedgerOf } from "../domain/rules/kitchen/firesideClues.js";
import { kitchenAway, kitchenModeView, probeFireside } from "./kitchenView.js";
import { itemRefOf } from "./kitchenAffairsActions.js";
import { aggregateCulinaryArtCookMods } from "../domain/rules/kitchen/culinaryManuals.js";

export const CELLAR_BASES = Object.freeze([...new Set(CELLAR_RECIPES.map((r) => r.base))]);
export const CELLAR_QUS = Object.freeze([...new Set(CELLAR_RECIPES.map((r) => r.qu))]);
export { DISTILLER_ITEM, NEIGONG_INSTANT_RICEWINE, OVERDUE_DEGRADE_DAYS, OVERDUE_SPOIL_DAYS, ERRAND_DISHES, ZAOWANG_REP_MULT };
// 新鲜度三档的夜色语义（色标取 tokens：新鲜 --good / 临期 --warn / 发馊 --danger-text）
export const FRESH_TONE = Object.freeze({ 新鲜: "fresh", 不新鲜: "near", 馊了: "spoiled", 不坏: "keep" });
export const FRESH_LABEL = Object.freeze({ 新鲜: "新鲜", 不新鲜: "临期", 馊了: "发馊", 不坏: "久放不坏" });

const nameOf = (it) => (typeof it === "object" ? it?.name : it);
const blockOf = (run) => {
  try {
    const p = run();
    return p?.pass ? null : p?.refuse || "眼下办不了";
  } catch {
    return "这一项的账目残缺，暂时办不了";
  }
};
const countIn = (inv, name) => inv.filter((it) => nameOf(it) === name).length;

// ── 溪边酒窖 ──────────────────────────────────────────────────────────────
export function findRecipe(base, qu, distilled) {
  return CELLAR_RECIPES.find((r) => r.base === base && r.qu === qu && r.distilled === Boolean(distilled)) || null;
}

export function cellarView(state, { base = CELLAR_BASES[0], qu = CELLAR_QUS[0], distilled = false } = {}) {
  const inv = Array.isArray(state?.inv) ? state.inv : [];
  const day = dayOfTime(state?.time);
  const neigong = neigongOf(state);
  const distiller = hasDistiller(state);
  const recipes = CELLAR_RECIPES.map((r) => ({
    ...r, ripenDays: dueDayOf(r, neigong, day) - day,
    ready: countIn(inv, r.base) > 0 && countIn(inv, r.qu) > 0 && (!r.distilled || distiller),
  }));
  const pick = findRecipe(base, qu, distilled);
  const preview = pick ? {
    ...pick, ripenDays: dueDayOf(pick, neigong, day) - day, instant: dueDayOf(pick, neigong, day) === day,
    haveBase: countIn(inv, pick.base), haveQu: countIn(inv, pick.qu),
    block: blockOf(() => probeCellarDown(state, { recipeId: pick.id })),
  } : null;
  const tanks = cellarOf(state?.varTree).tanks.map((tk) => {
    const r = recipeOf(tk.recipeId);
    const span = Math.max(1, tk.dueDay - tk.downDay);
    const q = harvestQualityOf(tk, day);
    const overdue = day - tk.dueDay;
    return {
      id: tk.id, result: r?.result || tk.recipeId, family: r?.family || "", downDay: tk.downDay, dueDay: tk.dueDay,
      progress: Math.max(0, Math.min(1, (day - tk.downDay) / span)), daysLeft: Math.max(0, tk.dueDay - day),
      status: tk.state === "spoiled" || q.spoiled ? "spoiled" : overdue >= 0 ? (q.degraded ? "degraded" : "ready") : "brewing",
      overdue: Math.max(0, overdue),
      block: blockOf(() => probeCellarUp(state, { tankId: tk.id })),
    };
  });
  const cs = state?.companionState;
  return {
    here: atCellar(state), day, neigong, distiller, recipes, preview, tanks,
    suTang: { unlocked: Boolean(cs?.suTang?.unlocked), tends: suTangTendsCellar(cs), brewing: Number(cs?.suTang?.brewing) || 0 },
  };
}

// ── 食材袋：单件新鲜度与馊料双出口 ────────────────────────────────────────
export function pouchFreshView(state) {
  const inv = Array.isArray(state?.inv) ? state.inv : [];
  const day = dayOfTime(state?.time);
  const pv = pouchView(inv, day);
  const freshExtra = aggregateCulinaryArtCookMods(state?.varTree).freshDays || 0;
  const items = [];
  for (const cell of pv.cells) {
    for (const index of cell.indices) {
      const f = freshnessOf(inv[index], day, freshExtra); // COOK-12 功法保鲜延长与沤肥同口径
      items.push({ index, ref: itemRefOf(inv, index, day), key: `${cell.key}#${index}`, name: cell.name, zone: cell.zone, quality: cell.quality, state: f.state, label: FRESH_LABEL[f.state] || f.state, tone: FRESH_TONE[f.state] || "keep", daysLeft: f.daysLeft });
    }
  }
  const order = { spoiled: 0, near: 1, fresh: 2, keep: 3 };
  items.sort((a, b) => order[a.tone] - order[b.tone] || (a.daysLeft ?? 99) - (b.daysLeft ?? 99));
  const spoiled = items.filter((it) => it.tone === "spoiled");
  const atHome = atCreeksideHome(state?.room?.name, state?.innerRoomName);
  const km = kitchenModeView(state);
  const canCook = atCellar(state) || (km.active && !kitchenAway(state));
  return {
    used: pv.used, capacity: pv.capacity, items,
    counts: { fresh: items.filter((i) => i.tone === "fresh").length, near: items.filter((i) => i.tone === "near").length, spoiled: spoiled.length },
    compost: { batches: compostLedgerOf(state?.varTree).batches, block: !spoiled.length ? "袋里没有馊料" : atHome ? null : "沤肥得回溪边小屋的菜畦" },
    dark: { block: !spoiled.length ? "袋里没有馊料" : canCook ? null : "炼黑暗料理得站在灶边（溪边小屋灶房或驻灶营业的灶上）" },
  };
}

// ── 余味定星：星账 + 今日一席四线预估（今日亲手菜 + 背包最好的一壶酒）─────────
export function yuweiView(state) {
  const stars = readYuweiStars(state?.varTree);
  const day = dayOfTime(state?.time);
  const dishes = cookLedgerOf(state).dishes.filter((d) => dayOfTime(d?.time) === day).slice(-3);
  const inv = Array.isArray(state?.inv) ? state.inv : [];
  const wineIdx = pickWineIndex(inv);
  const wine = wineIdx >= 0 ? inv[wineIdx] : null;
  const facts = composeGrandLines(dishes, wine);
  const verdict = yuweiGrandVerdict(facts.lines, facts);
  return {
    tier: stars.tier, tierLabel: PIN_TIERS.find((t) => t.tier === stars.tier)?.label || "未簪星", pinned: stars.pinned,
    lines: ["主菜", "汤", "小吃", "酒水"].map((k) => ({ key: k, score: facts.lines[k] ?? null })),
    wineName: wine ? nameOf(wine) : null,
    verdict: verdict ? { tier: verdict.tier, label: PIN_TIERS.find((t) => t.tier === verdict.tier)?.label || "", avg: Math.round(verdict.avg), bonus: verdict.bonusApplied } : null,
  };
}

// ── 请厨差事与围炉夜话 ───────────────────────────────────────────────────
export function errandView(state) {
  // 直接复用后端 liveActive：过周未上席、发布者已死/离场/入队的旧单都作废（PR #915 Review 修：原先只抄了周次判断）
  const active = liveActive(state);
  const zaowang = (state?.flags || []).includes(ZAOWANG_FLAG);
  const board = errandBoard(state).map((e) => ({
    ...e,
    orderCopy: e.pointer ? null : errandOrderCopy(e),
    block: e.pointer ? null : blockOf(() => probeErrandTake(state, e.id)),
  }));
  let current = null;
  if (active) {
    const p = publisherByKey(active.key);
    const made = p ? errandDishes(cookLedgerOf(state), active, p) : [];
    const store = dishStoreView(state);
    const wines = availableWinesView(state);
    const dest = makeErrandServeDestination(p);
    const atVenue = p ? (state?.room?.name === p.district && (!p.inner || state?.innerRoomName === p.inner)) : false;
    const place = [p?.district, p?.inner].filter(Boolean).join("·");
    const deliverStoreBlock = !atVenue
      ? `得到${place}去上菜。`
      : store.portions < ERRAND_DISHES
        ? `菜库眼下只有 ${store.portions} 份菜，凑满 ${ERRAND_DISHES} 道才能交差。`
        : (!p?.strict && wines.length === 0 ? "三菜一酒，背包里还缺一壶酒。" : null);
    const payout = active.delivered && p
      ? errandPayout(p, { roundAvg: active.delivered.avg, offendedNames: active.delivered.offendedNames }, { zaowang })
      : null;
    const deliverCopy = active.delivered && p
      ? errandDeliverCopy({
        publisher: p,
        dishes: active.delivered.dishes || [],
        wineName: active.delivered.wine || null,
        avg: active.delivered.avg,
        offendedNames: active.delivered.offendedNames || [],
        delegate: Boolean(active.delivered.delegate),
        fromDishStore: Boolean(active.delivered.fromDishStore),
      })
      : null;
    const rewardCopy = payout && p
      ? errandRewardCopy({ publisher: p, payout, delivered: active.delivered, zaowang })
      : null;
    current = {
      id: active.id, kind: p?.kind || "", npcName: p?.npcName || "", district: p?.district || "", inner: p?.inner || null, strict: Boolean(p?.strict),
      orderCopy: p ? errandOrderCopy(p) : null,
      destination: { key: dest.key, label: dest.label, maxFood: dest.maxFood, wineRule: dest.wineRule },
      dishStore: store.dishes,
      dishPortions: store.portions,
      wines,
      deliverStoreBlock,
      made: made.map((d) => ({ name: d.name, score: Math.round(Number(d.score) || 0) })), need: ERRAND_DISHES,
      delivered: active.delivered || null,
      deliverCopy,
      payout,
      rewardCopy,
      step: active.delivered ? "report" : (made.length >= ERRAND_DISHES || store.portions >= ERRAND_DISHES ? "deliver" : "prepare"),
      deliverSelf: blockOf(() => probeErrandDeliver(state, { delegate: false })),
      deliverSuTang: blockOf(() => probeErrandDeliver(state, { delegate: true })),
      report: blockOf(() => probeErrandReport(state)),
    };
  }
  const cs = state?.companionState;
  const favor = Number(state?.varTree?.角色?.苏唐?.好感度);
  const fire = firesideLedgerOf(state?.varTree);
  const km = kitchenModeView(state);
  return {
    board, current,
    zaowang,
    suTangProxy: suTangFullServiceUnlocked(cs, favor) && isSuTangAvailable(cs),
    draft: km.draft, draftCap: km.draftCap, kitchenActive: km.active,
    fireside: { block: blockOf(() => probeFireside(state, {})), last: Array.isArray(fire.last) ? fire.last : [], toldCount: fire.told.length },
  };
}
