// COOK-7A 溪边酒窖跨日酿造（确定性纯函数，零 AI、零 UI、不读写 localStorage）。
// 3 基底 × 4 曲 = 12 本酿 + 6 蒸馏系（须玩家真实持有锦官城蒸馏器）= 18 配方。
// 账落 varTree.世界.酒窖.tanks；跨日成熟/降质/变味全确定性；苏唐看坛走 suTangTendsCellar 既有闸。
import { seedCulinaryArts } from "./culinaryArts.js";
import { advanceBrewing, suTangTendsCellar } from "../companion/suTangKitchen.js";
import { dayOfTime } from "../economy/pouch.js";
import { homesteadHouseOf } from "../map/homestead.js";
import { makeNamedItem } from "../../data/items/catalog.js";
import { aggregateCulinaryArtCookMods, learnCulinaryArt, manualOf } from "./culinaryManuals.js";
import { agingKindOf, applyQualitySteps, evaluateAging } from "./preservation.js";

export const CELLAR_PATH = "酒窖";
export const DISTILLER_ITEM = "锦官城蒸馏器";
export const NEIGONG_INSTANT_RICEWINE = 50; // 内功≥50 米酒立等可取（终版口径）
export const OVERDUE_DEGRADE_DAYS = 1;  // 到期未起 1 天即降质
export const OVERDUE_SPOIL_DAYS = 3;    // 3 天变味成酸败酒
const INSTANT_FAMILY = "米酒";

// 18 确定性配方：base×qu 本酿 12 + 蒸馏 6。result 全部在 catalog（测试锁）。
export const CELLAR_RECIPES = Object.freeze([
  { id: "brew_qk_tian", base: "鱼定村青稞", qu: "甜酒曲", distilled: false, family: "米酒", ageDays: 2, result: "溪边青稞米酒" },
  { id: "brew_qk_mai", base: "鱼定村青稞", qu: "麦曲", distilled: false, family: "黄酒", ageDays: 4, result: "青稞黄酒" },
  { id: "brew_qk_da", base: "鱼定村青稞", qu: "大曲", distilled: false, family: "黄酒", ageDays: 3, result: "青稞浊酒" },
  { id: "brew_qk_zang", base: "鱼定村青稞", qu: "藏曲", distilled: false, family: "米酒", ageDays: 3, result: "藏家青稞酒" },
  { id: "brew_dm_tian", base: "蜀南大米", qu: "甜酒曲", distilled: false, family: "米酒", ageDays: 2, result: "糯米甜酒" },
  { id: "brew_dm_mai", base: "蜀南大米", qu: "麦曲", distilled: false, family: "黄酒", ageDays: 4, result: "蜀南黄酒" },
  { id: "brew_dm_da", base: "蜀南大米", qu: "大曲", distilled: false, family: "黄酒", ageDays: 3, result: "米香浊酒" },
  { id: "brew_dm_zang", base: "蜀南大米", qu: "藏曲", distilled: false, family: "米酒", ageDays: 3, result: "藏式米酒" },
  { id: "brew_my_tian", base: "麦芽", qu: "甜酒曲", distilled: false, family: "米酒", ageDays: 2, result: "麦芽甜酿" },
  { id: "brew_my_mai", base: "麦芽", qu: "麦曲", distilled: false, family: "黄酒", ageDays: 4, result: "麦芽黄酒" },
  { id: "brew_my_da", base: "麦芽", qu: "大曲", distilled: false, family: "黄酒", ageDays: 3, result: "麦烧浊酒" },
  { id: "brew_my_zang", base: "麦芽", qu: "藏曲", distilled: false, family: "米酒", ageDays: 3, result: "藏曲麦酒" },
  // 蒸馏系：须锦官城蒸馏器（按玩家真实持有判定，不新造获取链）
  { id: "dist_qk_da", base: "鱼定村青稞", qu: "大曲", distilled: true, family: "白酒", ageDays: 5, result: "青稞烧刀子" },
  { id: "dist_dm_da", base: "蜀南大米", qu: "大曲", distilled: true, family: "白酒", ageDays: 5, result: "蜀南烧酒" },
  { id: "dist_my_da", base: "麦芽", qu: "大曲", distilled: true, family: "白酒", ageDays: 5, result: "麦香烧酒" },
  { id: "dist_qk_zang", base: "鱼定村青稞", qu: "藏曲", distilled: true, family: "白酒", ageDays: 6, result: "高原烈酒" },
  { id: "dist_dm_mai", base: "蜀南大米", qu: "麦曲", distilled: true, family: "药酒", ageDays: 6, result: "固本药酒" },
  { id: "dist_my_mai", base: "麦芽", qu: "麦曲", distilled: true, family: "药酒", ageDays: 6, result: "清风药酒" },
  // COOK-14 中原新酒曲（即墨老黄酒曲 / 绍兴花雕陈曲）本酿配方
  { id: "brew_my_jimo", base: "麦芽", qu: "即墨老黄酒曲", distilled: false, family: "黄酒", ageDays: 4, result: "即墨老黄酒" },
  { id: "brew_dm_huadiao", base: "蜀南大米", qu: "绍兴花雕陈曲", distilled: false, family: "黄酒", ageDays: 4, result: "绍兴花雕女儿红" },
]);

export const recipeOf = (recipeId) => CELLAR_RECIPES.find((r) => r.id === recipeId) || null;
export const recipeByResult = (resultName) => CELLAR_RECIPES.find((r) => r.result === resultName) || null;

// 内功读法：十一艺账 内功优先，无账按七维播种推导（与评分同口径，旧档不炸）。
export function neigongOf(state) {
  // 十七功（新版武学体系）：内功读十七功
  const md = state?.char?.martialDims;
  if (md?.version === 2 && Number.isFinite(Number(md?.dims?.内功))) return Math.max(0, Math.min(100, Number(md.dims.内功)));
  const arts = state?.varTree?.世界?.灶艺?.arts;
  if (arts && typeof arts === "object" && Number.isFinite(arts.内功)) return Math.max(0, Math.min(100, arts.内功));
  return seedCulinaryArts(state?.char?.special || {}).内功;
}

// 催酿表（确定性无骰子）：内功≥50 米酒立等可取；≥80 余类 -2 日；≥50 -1 日；下限 1 日。
// manualCut：COOK-12 厨艺功法的出酒天数减少（缺省 0，与内功催酿相加，下限仍 1 日）
export function dueDayOf(recipe, neigong, downDay, manualCut = 0) {
  if (recipe.family === INSTANT_FAMILY && neigong >= NEIGONG_INSTANT_RICEWINE) return downDay;
  const cut = (neigong >= 80 ? 2 : neigong >= 50 ? 1 : 0) + Math.max(0, Number(manualCut) || 0);
  return downDay + Math.max(1, recipe.ageDays - cut);
}

export const cellarOf = (varTree) => {
  const raw = varTree?.世界?.[CELLAR_PATH];
  return { tanks: Array.isArray(raw?.tanks) ? raw.tanks : [] };
};

// 蒸馏器持有判定：背包任一在册即真（既有读法，不新造链）。
export function hasDistiller(state) {
  const inv = state?.inv || [];
  return inv.some((it) => (typeof it === "object" ? it?.name : it) === DISTILLER_ITEM);
}

// 地点闸：须在溪边小屋的灶房（homesteadHouseOf 归栋口径 + 房间须为灶房）——
// 别处厨房（山间别墅一楼客厅/客栈灶间等）一律拒绝零状态。
const CELLAR_ROOMS = new Set(["灶房", "灶棚"]);

export function atCellar(state) {
  // 内层口径：进小屋后 room.name 仍是据点「鱼定村」，房名在 innerRoomName（灶房与灶棚同连石窖）。
  const inner = state?.innerRoomName;
  const roomName = state?.room?.name;
  if (inner) return CELLAR_ROOMS.has(inner) && roomName === "鱼定村";
  // 兼容直读房名（调试/旧档快照）：homesteadHouseOf 归栋锁溪边小屋。
  return CELLAR_ROOMS.has(roomName) && homesteadHouseOf(roomName) === "溪边小屋";
}

const REFUSE = (text) => Object.freeze({ pass: false, refuse: text });
const PASS = Object.freeze({ pass: true });
const itemName = (it) => (typeof it === "object" ? it?.name : it);
const cellarPatch = (prev, tanks) => ({
  ...(prev || {}),
  世界: { ...((prev || {}).世界 || {}), [CELLAR_PATH]: { ...((prev || {}).世界?.[CELLAR_PATH] || {}), tanks } },
});

// COOK-12 酿酒里程碑：起出的好酒（不含酸败）计进 酒窖.brewed，满 3 坛领悟「灶头小曲快酿法」（ART-37）。
// 玩家亲手起坛与苏唐看坛自动起酒共用这一账；已学过不重复学。返回 { varTree, learnedName }。
export const BREW_MILESTONE_ART = "ART-37";
export const BREW_MILESTONE_COUNT = 3;
export function countBrewed(varTree, n) {
  if (!(n > 0)) return { varTree, learnedName: null };
  const world = varTree?.世界 || {};
  const cellar = world[CELLAR_PATH] || {};
  const brewed = (Number(cellar.brewed) || 0) + n;
  let next = { ...(varTree || {}), 世界: { ...world, [CELLAR_PATH]: { ...cellar, brewed } } };
  let learnedName = null;
  if (brewed >= BREW_MILESTONE_COUNT) {
    const r = learnCulinaryArt(next, BREW_MILESTONE_ART);
    if (r.learned) { next = r.varTree; learnedName = manualOf(BREW_MILESTONE_ART).name; }
  }
  return { varTree: next, learnedName };
}
const brewMilestoneLog = (varTree, n) => {
  const name = countBrewed(varTree, n).learnedName;
  return name ? [{ t: "sys", text: `  ✦ 酿满${BREW_MILESTONE_COUNT}坛，领悟厨艺功法「${name}」。` }] : [];
};

// ── 下坛 ────────────────────────────────────────────────────────────────
// 坛号：同配方同日递增序号，扫到窖里没有的那一个为止——严格不与现存坛子重号。
export function uniqueTankId(tanks, recipeId, day) {
  const taken = new Set((tanks || []).map((tk) => tk?.id));
  let seq = 1;
  while (taken.has(`tank_${recipeId}_${day}_${seq}`)) seq += 1;
  return `tank_${recipeId}_${day}_${seq}`;
}
export function probeCellarDown(state, { recipeId } = {}) {
  const recipe = recipeOf(recipeId);
  if (!recipe) return REFUSE("没听说过这个酿法");
  if (!atCellar(state)) return REFUSE("酒窖在溪边小屋灶房后头——得站在小屋灶房才下得了坛");
  const inv = (state?.inv || []).map(itemName);
  if (!inv.includes(recipe.base)) return REFUSE(`缺基底「${recipe.base}」`);
  if (!inv.includes(recipe.qu)) return REFUSE(`缺曲「${recipe.qu}」`);
  if (recipe.distilled && !hasDistiller(state)) return REFUSE("这路烧酒非锦官城蒸馏器不可");
  return PASS;
}

export function settleCellarDown(state, { recipeId } = {}) {
  const probe = probeCellarDown(state, { recipeId });
  if (!probe.pass) return { changes: {}, logs: [{ t: "sys", text: `  ${probe.refuse}` }] };
  const recipe = recipeOf(recipeId);
  const day = dayOfTime(state.time);
  const neigong = neigongOf(state);
  const dueDay = dueDayOf(recipe, neigong, day, aggregateCulinaryArtCookMods(state.varTree).brewDaysCut);
  const inv = [...(state.inv || [])];
  for (const name of [recipe.base, recipe.qu]) {
    const idx = inv.findIndex((it) => itemName(it) === name);
    if (idx >= 0) inv.splice(idx, 1);
  }
  const tankOf = (tanks) => ({ id: uniqueTankId(tanks, recipeId, day), recipeId, downDay: day, dueDay, state: "brewing" });
  return {
    changes: {
      inv,
      time: (state.time || 0) + 1,
      // 坛号按落账当刻的窖账现分配（PR #915 Review 修：原用 tanks.length+1，起过坛再封会与残坛重号）
      varTree: (prev) => {
        const tanks = cellarOf(prev).tanks;
        return cellarPatch(prev, [...tanks, tankOf(tanks)]);
      },
    },
    logs: [{ t: "sys", text: `  下坛：${recipe.base}配${recipe.qu}封坛，${dueDay - day > 0 ? `约${dueDay - day}日` : "立等"}可起（${recipe.result}）。` }],
  };
}

// ── 起坛（玩家亲手）──────────────────────────────────────────────────────
export function probeCellarUp(state, { tankId } = {}) {
  if (!atCellar(state)) return REFUSE("酒窖在溪边小屋灶房后头——得站在小屋灶房才起得了坛");
  const tank = cellarOf(state.varTree).tanks.find((tk) => tk.id === tankId);
  if (!tank) return REFUSE("窖里没有这坛酒");
  const day = dayOfTime(state.time);
  if (day < tank.dueDay) return REFUSE(`还不到日子——约${tank.dueDay - day}日后可起`);
  if (tank.state === "spoiled") return REFUSE("这坛已经酸败，倒了罢");
  return PASS;
}

// 产物定质：perishable: false 或显式坛藏/老卤/晾腊工艺永不酸败降质，支持越陈越香；
// 其余旧坛维持逾期 1-2 天降一档、3 天及以上酸败。
export function harvestQualityOf(tank, day) {
  if (tank?.perishable === false || agingKindOf(tank) !== null) {
    const aging = evaluateAging({ ...tank, agingKind: agingKindOf(tank) || "坛藏" }, day);
    return { spoiled: false, degraded: false, aged: true, aging };
  }
  const overdue = day - tank.dueDay;
  if (overdue >= OVERDUE_SPOIL_DAYS) return { spoiled: true };
  if (overdue >= OVERDUE_DEGRADE_DAYS) return { degraded: true };
  return {};
}

const QUALITY_DOWN = { 蓝: "绿", 绿: "白", 白: "白" };
const QUALITY_UP = { 白: "绿", 绿: "蓝", 蓝: "紫" };
export const BREW_QUALITY_STEP = 10;

// 起坛产出（玩家亲手与苏唐看坛共用一账）：产物经 makeNamedItem 取名录实物——
// tags/category/consumable 全带（战前餐/道具槽/三菜一酒/米酒配甜按 tag 认得到），降质只覆盖品质档。
export function harvestTank(state, tankId, day) {
  const tanks = cellarOf(state.varTree).tanks;
  const tank = tanks.find((tk) => tk.id === tankId);
  if (!tank) return null;
  const recipe = recipeOf(tank.recipeId);
  if (!recipe) return null;
  const q = harvestQualityOf(tank, day);
  const spoiled = q.spoiled || tank.state === "spoiled";
  const item = makeNamedItem(spoiled ? "酸败酒" : recipe.result) || { name: spoiled ? "酸败酒" : recipe.result, category: "misc" };
  if (!spoiled && q.degraded) item.quality = QUALITY_DOWN[item.quality] || "白";
  if (!spoiled && q.aged) {
    if (q.aging?.qualitySteps > 0) item.quality = applyQualitySteps(item.quality, q.aging.qualitySteps);
    item.perishable = false;
    item.aging = q.aging;
  }
  // COOK-12：陈酿品质点满 10 升一档（打狗搅曲催酿棍、琼隆古窖封坛术等），酸败不升
  if (!spoiled && (aggregateCulinaryArtCookMods(state.varTree).brewQuality || 0) >= BREW_QUALITY_STEP) item.quality = QUALITY_UP[item.quality] || item.quality;
  return { tank, recipe, item, spoiled };
}

export function settleCellarUp(state, { tankId } = {}) {
  const probe = probeCellarUp(state, { tankId });
  if (!probe.pass) return { changes: {}, logs: [{ t: "sys", text: `  ${probe.refuse}` }] };
  const day = dayOfTime(state.time);
  const got = harvestTank(state, tankId, day);
  if (!got) return { changes: {}, logs: [{ t: "sys", text: "  窖里没有这坛酒" }] };
  const tankIdRef = tankId;
  return {
    changes: {
      inv: (prev) => [...(prev || []), got.item],
      time: (state.time || 0) + 1,
      companionState: (prev) => advanceBrewing(prev),
      // 只移除匹配的第一坛：旧档若已有重号残坛，也不会一次起坛删两坛
      varTree: (prev) => {
        const tanks = cellarOf(prev).tanks;
        const at = tanks.findIndex((tk) => tk.id === tankIdRef);
        if (at < 0) return prev;
        return countBrewed(cellarPatch(prev, tanks.filter((_, i) => i !== at)), got.spoiled ? 0 : 1).varTree;
      },
    },
    logs: [{ t: "sys", text: `  起坛：${got.item.name}入背包${got.spoiled ? "（酸败了）" : ""}，苏唐酿酒技 +2。` }, ...brewMilestoneLog(state.varTree, got.spoiled ? 0 : 1)],
    spoiled: !!got.spoiled, // PR D1：酸败的一坛不涨十七功
  };
}

// ── 跨日账（纯计划）：到期转熟；苏唐看坛 overdue>=0 一律按到期品质自动起酒防错期；
// 无人看坛逾期降质、3 天酸败。返回 { tanks, autoItems } 或 null（零变化）。
function planTick(varTree, day, tends) {
  const cur = cellarOf(varTree);
  if (!cur.tanks.length) return null;
  let changed = false;
  const autoItems = [];
  const tanks = [];
  for (const tank of cur.tanks) {
    if (tank.state === "brewing" || tank.state === "mature") {
      const overdue = day - tank.dueDay;
      const preservedTank = tank.perishable === false || agingKindOf(tank) !== null;
      if (overdue >= 0 && tends) {
        // 苏唐在队/留守：到期即自动起酒（跨多日跳天也照起，按实际逾期判降质），绝不令错期酸败
        const recipe = recipeOf(tank.recipeId);
        if (recipe) {
          const q = harvestQualityOf(tank, day);
          const item = makeNamedItem(recipe.result) || { name: recipe.result, category: "misc" };
          if (q.degraded) item.quality = QUALITY_DOWN[item.quality] || "白";
          if (q.aged) {
            if (q.aging?.qualitySteps > 0) item.quality = applyQualitySteps(item.quality, q.aging.qualitySteps);
            item.perishable = false;
            item.aging = q.aging;
          }
          autoItems.push(item);
          changed = true;
          continue;
        }
      }
      if (!tends) {
        if (!preservedTank && overdue >= OVERDUE_SPOIL_DAYS) {
          tanks.push({ ...tank, state: "spoiled" });
          changed = true;
          continue;
        }
        if (overdue >= 0 && tank.state === "brewing") {
          tanks.push({ ...tank, state: "mature" });
          changed = true;
          continue;
        }
      }
    }
    tanks.push(tank);
  }
  return changed ? { tanks, autoItems } : null;
}

export function tickCellar(state) {
  const day = dayOfTime(state.time);
  const tends = suTangTendsCellar(state?.companionState);
  return planTick(state?.varTree, day, tends);
}

// worldRules 注册壳：deps 读天数+酒窖账+苏唐闸；补丁全函数式基于 prev 重算/追加，
// 不覆盖同 tick 其他写入。
export const cellarBrewingRule = {
  id: "cellarBrewing",
  deps: (state) => [dayOfTime(state?.time), JSON.stringify((state?.varTree?.世界?.[CELLAR_PATH]?.tanks || []).map((tk) => [tk.id, tk.state, tk.dueDay])), !!state?.companionState?.suTang?.unlocked],
  run: (state) => {
    const day = dayOfTime(state.time);
    const tends = suTangTendsCellar(state?.companionState);
    const plan = planTick(state?.varTree, day, tends);
    if (!plan) return null;
    const changes = {
      varTree: (prev) => {
        const p = planTick(prev, day, tends);
        if (!p) return prev;
        return countBrewed(cellarPatch(prev, p.tanks), p.autoItems.filter((it) => it.name !== "酸败酒").length).varTree;
      },
    };
    if (plan.autoItems.length) {
      changes.inv = (prev) => [...(prev || []), ...plan.autoItems];
      changes.companionState = (prev) => plan.autoItems.reduce((cs) => advanceBrewing(cs), prev);
    }
    return {
      changes,
      logs: [...plan.autoItems.map((it) => ({ t: "sys", text: `  苏唐看坛起酒：${it.name}已入背包。` })),
        ...brewMilestoneLog(state.varTree, plan.autoItems.filter((it) => it.name !== "酸败酒").length)],
    };
  },
};

// ── 派发链辅助（features/intent stepEffect 消费）─────────────────────────
// 下坛候选：背包当前真酿得了的配方产物名（基底+曲在册，蒸馏系须持蒸馏器）。
export function brewableOptions(state) {
  const inv = (state?.inv || []).map(itemName);
  return CELLAR_RECIPES.filter((r) => inv.includes(r.base) && inv.includes(r.qu) && (!r.distilled || hasDistiller(state))).map((r) => r.result);
}
// 起坛候选：到期可起的坛（产物名×坛 id 对照——同名多坛取最老一坛）。
export function harvestableTanks(state) {
  const day = dayOfTime(state?.time);
  return cellarOf(state?.varTree).tanks.filter((tk) => day >= tk.dueDay && tk.state !== "spoiled").map((tk) => ({ tankId: tk.id, result: recipeOf(tk.recipeId)?.result || tk.recipeId }));
}
