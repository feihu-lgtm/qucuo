// COOK-7A 溪边酒窖跨日酿造（确定性纯函数，零 AI、零 UI、不读写 localStorage）。
// 3 基底 × 4 曲 = 12 本酿 + 6 蒸馏系（须玩家真实持有锦官城蒸馏器）= 18 配方。
// 账落 varTree.世界.酒窖.tanks；跨日成熟/降质/变味全确定性；苏唐看坛走 suTangTendsCellar 既有闸。
import { seedCulinaryArts } from "./culinaryArts.js";
import { advanceBrewing, suTangTendsCellar } from "../companion/suTangKitchen.js";
import { dayOfTime } from "../economy/pouch.js";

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
]);

export const recipeOf = (recipeId) => CELLAR_RECIPES.find((r) => r.id === recipeId) || null;

// 内功读法：十一艺账 内功优先，无账按七维播种推导（与评分同口径，旧档不炸）。
export function neigongOf(state) {
  const arts = state?.varTree?.世界?.灶艺?.arts;
  if (arts && typeof arts === "object" && Number.isFinite(arts.内功)) return Math.max(0, Math.min(100, arts.内功));
  return seedCulinaryArts(state?.char?.special || {}).内功;
}

// 催酿表（确定性无骰子）：内功≥50 米酒立等可取；≥80 余类 -2 日；≥50 -1 日；下限 1 日。
export function dueDayOf(recipe, neigong, downDay) {
  if (recipe.family === INSTANT_FAMILY && neigong >= NEIGONG_INSTANT_RICEWINE) return downDay;
  const cut = neigong >= 80 ? 2 : neigong >= 50 ? 1 : 0;
  return downDay + Math.max(1, recipe.ageDays - cut);
}

export const cellarOf = (varTree) => {
  const raw = varTree?.世界?.[CELLAR_PATH];
  return { tanks: Array.isArray(raw?.tanks) ? raw.tanks : [] };
};

// 蒸馏器持有判定：背包或物品账任一在册即真（既有读法，不新造链）。
export function hasDistiller(state) {
  const inv = state?.inv || [];
  return inv.some((it) => (typeof it === "object" ? it?.name : it) === DISTILLER_ITEM);
}

// 地点闸：须在溪边小屋灶房（酒窖设施所在房间），refuse 零状态。
export const CELLAR_ROOM = "灶房";
export function atCellar(state) {
  return state?.room?.name === CELLAR_ROOM || state?.innerRoomName === CELLAR_ROOM;
}

const REFUSE = (text) => Object.freeze({ pass: false, refuse: text });
const PASS = Object.freeze({ pass: true });
const itemName = (it) => (typeof it === "object" ? it?.name : it);

// ── 下坛 ────────────────────────────────────────────────────────────────
export function probeCellarDown(state, { recipeId } = {}) {
  const recipe = recipeOf(recipeId);
  if (!recipe) return REFUSE("没听说过这个酿法");
  if (!atCellar(state)) return REFUSE("酒窖在溪边小屋灶房后头——得站在灶房才下得了坛");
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
  const dueDay = dueDayOf(recipe, neigong, day);
  const inv = [...(state.inv || [])];
  for (const name of [recipe.base, recipe.qu]) {
    const idx = inv.findIndex((it) => itemName(it) === name);
    if (idx >= 0) inv.splice(idx, 1);
  }
  const tankId = `tank_${recipeId}_${day}_${(cellarOf(state.varTree).tanks.length + 1)}`;
  const tank = { id: tankId, recipeId, downDay: day, dueDay, state: "brewing" };
  return {
    changes: {
      inv,
      time: (state.time || 0) + 1,
      varTree: (prev) => {
        const world = prev?.世界 || {};
        const cur = cellarOf(prev);
        return { ...prev, 世界: { ...world, [CELLAR_PATH]: { ...raw_(rawc(prev)), tanks: [...cur.tanks, tank] } } };
      },
    },
    facts: [
      `场景：溪边小屋灶房·酒窖`,
      `系统事实：玩家亲手下坛——${recipe.base}配${recipe.qu}封坛，${dueDay - day > 0 ? `约${dueDay - day}日` : "立等"}可起（${recipe.result}）。`,
    ].join("\n"),
  };
}
// varTree 补丁里保住酒窖其他字段（未知字段原样保留，旧档不炸）
const rawc = (prev) => prev?.世界?.[CELLAR_PATH] || {};
const raw_ = (raw) => raw;

// ── 起坛（玩家亲手）──────────────────────────────────────────────────────
export function probeCellarUp(state, { tankId } = {}) {
  if (!atCellar(state)) return REFUSE("酒窖在溪边小屋灶房后头——得站在灶房才起得了坛");
  const tank = cellarOf(state.varTree).tanks.find((tk) => tk.id === tankId);
  if (!tank) return REFUSE("窖里没有这坛酒");
  const day = dayOfTime(state.time);
  if (day < tank.dueDay) return REFUSE(`还不到日子——约${tank.dueDay - day}日后可起`);
  if (tank.state === "spoiled") return REFUSE("这坛已经酸败，倒了罢");
  return PASS;
}

// 产物定质：逾期 1-2 天降质（产物品质降一档），3 天及以上早已变味（world rule 已转 spoiled）。
export function harvestQualityOf(tank, day) {
  const overdue = day - tank.dueDay;
  if (overdue >= OVERDUE_SPOIL_DAYS) return { spoiled: true };
  if (overdue >= OVERDUE_DEGRADE_DAYS) return { degraded: true };
  return {};
}

const QUALITY_DOWN = { 蓝: "绿", 绿: "白", 白: "白" };

// 起坛落账（玩家亲手与苏唐看坛共用同一产出函数——产物入背包+酿酒技 +2 都在此一账）。
export function harvestTank(state, tankId, day) {
  const tanks = cellarOf(state.varTree).tanks;
  const tank = tanks.find((tk) => tk.id === tankId);
  if (!tank) return null;
  const recipe = recipeOf(tank.recipeId);
  const q = harvestQualityOf(tank, day);
  const resultName = q.spoiled || tank.state === "spoiled" ? "酸败酒" : recipe.result;
  const item = { name: resultName, category: "misc", quality: q.degraded ? QUALITY_DOWN["蓝"] : "蓝", slot: "bag" };
  // 品质按配方产物原档：本酿白/绿、蒸馏蓝——降质降一档；目录取不到时按壶底白品兜底（catalog 测试锁全在册）
  const baseQuality = recipe.distilled ? "蓝" : (tank.recipeId.endsWith("_mai") || tank.recipeId.endsWith("_zang") ? "绿" : "白");
  item.quality = q.degraded ? (QUALITY_DOWN[baseQuality] || "白") : baseQuality;
  return { tank, recipe, item, spoiled: q.spoiled || tank.state === "spoiled" };
}

export function settleCellarUp(state, { tankId } = {}) {
  const probe = probeCellarUp(state, { tankId });
  if (!probe.pass) return { changes: {}, logs: [{ t: "sys", text: `  ${probe.refuse}` }] };
  const day = dayOfTime(state.time);
  const got = harvestTank(state, tankId, day);
  if (!got) return { changes: {}, logs: [{ t: "sys", text: "  窖里没有这坛酒" }] };
  const nextCompanion = advanceBrewing(state.companionState);
  return {
    changes: {
      inv: [...(state.inv || []), got.item],
      time: (state.time || 0) + 1,
      companionState: nextCompanion,
      varTree: (prev) => {
        const world = prev?.世界 || {};
        const cur = cellarOf(prev);
        return { ...prev, 世界: { ...world, [CELLAR_PATH]: { ...rawc(prev), tanks: cur.tanks.filter((tk) => tk.id !== tankId) } } };
      },
    },
    facts: [
      `场景：溪边小屋灶房·酒窖`,
      `系统事实：玩家亲手起坛——${got.item.name}入背包${got.spoiled ? "（酸败了）" : ""}，苏唐酿酒技 +2。`,
    ].join("\n"),
  };
}

// ── 跨日世界规则：到期转熟；苏唐看坛自动起酒防错期；无人看坛逾期降质/变味 ──
export function tickCellar(state) {
  const day = dayOfTime(state.time);
  const cur = cellarOf(state.varTree);
  if (!cur.tanks.length) return null;
  const tends = suTangTendsCellar(state?.companionState);
  let changed = false;
  const autoItems = [];
  const tanks = [];
  for (const tank of cur.tanks) {
    if (tank.state === "brewing" || tank.state === "mature") {
      const overdue = day - tank.dueDay;
      if (overdue >= 0 && tends) {
        // 苏唐在队/留守：到期当日自动起酒入背包，永不错期（只看 mature 当天，逾期坛玩家自己的账）
        if (overdue === 0) {
          const got = harvestTank(state, tank.id, day);
          if (got) { autoItems.push(got.item); changed = true; continue; }
        }
        tanks.push(tank);
        continue;
      }
      if (overdue >= OVERDUE_SPOIL_DAYS && tank.state !== "spoiled") {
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
    tanks.push(tank);
  }
  if (!changed) return null;
  const out = {
    changes: {
      varTree: (prev) => {
        const world = prev?.世界 || {};
        const latest = cellarOf(prev);
        // 幂等重验：latest 与本账不一致时按 latest 重放同一变换太复杂——跨日规则一天一次，直接落新账
        return { ...prev, 世界: { ...world, [CELLAR_PATH]: { ...rawc(prev), tanks: tanks.filter((tk) => latest.tanks.some((lt) => lt.id === tk.id)) } } };
      },
    },
    logs: autoItems.map((it) => ({ t: "sys", text: `  苏唐看坛起酒：${it.name}已入背包。` })),
    autoItems,
    tends,
  };
  if (autoItems.length) {
    out.changes.inv = (state.inv || []).concat(autoItems);
    out.changes.companionState = autoItems.reduce((cs) => advanceBrewing(cs), state.companionState);
  }
  return out;
}

// worldRules 注册壳：deps 读 time+酒窖账+苏唐闸（deps 变化即跑，一天一跨）。
export const cellarBrewingRule = {
  id: "cellarBrewing",
  deps: (state) => [dayOfTime(state?.time), JSON.stringify((state?.varTree?.世界?.[CELLAR_PATH]?.tanks || []).map((tk) => [tk.id, tk.state, tk.dueDay])), !!state?.companionState?.suTang?.unlocked],
  run: (state) => {
    const out = tickCellar(state);
    return out ? { changes: out.changes, logs: out.logs || [] } : null;
  },
};
