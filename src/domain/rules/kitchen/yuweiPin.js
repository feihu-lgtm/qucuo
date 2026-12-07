// KITCHEN-3 余味评鉴游历线·世界规则两翼（Review/调度两轮退回修）：
//   ①questYuweiPinRule——任务 active 期间把余味钉在锦官城·醉仙楼（复用 游走册+驻足锁
//     现有机制，非平行驻留）；激活判据读 questProgress 实际 active 状态——放弃/失败/完成
//     一律解钉。锁只写一次（固定锁值），时间推进不再重复写 varTree。
//   ②yuweiStarRule——s3 达成（quest_yuwei1_pin 落旗）时判档簪星：只读任务事实
//     questProgress.yuwei_1_pingjian.cookHits（三段过闸时落账的命中菜快照），不回扫
//     dishes——段前旧菜不算、FIFO 20 挤不掉。tier 只升不降、pinned FIFO 20、幂等。
// 两翼皆确定性纯函数，无 AI；logs 只出事实行，叙事正文归 AI。
import { awardYuweiStars, pinTierForScores, pinTierForGrand, readYuweiStars } from "./chefRoster.js";
import { SU_TANG_RICE_WINE_SWEET_BONUS } from "../companion/suTangKitchen.js";

const YUWEI = "余味";
const QUEST_ID = "yuwei_1_pingjian";
const PIN_FLAG = "quest_yuwei1_pin";
const SENTINEL = "余味驻留";
// 固定锁值：远超任何真实时辰（时辰单调递增但量级有限），任务 active 期间实质永续；
// 解钉走哨兵路径删除，不靠自然过期。
const PIN_LOCK = 99999999;

// 三段达标灶位（与 quest/yuwei-1.js requiresCook 同源——改任务先改这里，测试锁一致性）
export const YUWEI_COOK_SPOTS = [
  { district: "打箭炉", inner: "大锅庄总号·灶房" },
  { district: "焚风渡", inner: "烈火铜锅肆·灶房" },
  { district: "锦官城", inner: "醉仙楼·后厨" },
];

// 三段 requiresCook 的 stage id（判档只认这三段各自过闸的那一道）
export const YUWEI_COOK_STAGES = ["s2_dajiange", "s2b_fengfeng", "s3_pin"];

// ── ①任务期驻留 ──
export function yuweiPinChanges(state) {
  const prog = state?.questProgress?.[QUEST_ID];
  const active = prog?.status === "active";
  const world = state?.varTree?.世界 || {};
  const registry = world.游走册 || {};
  const locks = world.驻足锁 || {};
  const owned = !!world[SENTINEL];

  if (active) {
    const cur = registry[YUWEI] || {};
    const needReg = cur.at !== "锦官城" || cur.inner !== "醉仙楼";
    const needLock = locks[YUWEI] !== PIN_LOCK;
    if (!needReg && !needLock && owned) return null; // 幂等：已钉好就不再写（时间推进零变化）
    return {
      varTree: (prev) => {
        const w = { ...(prev?.世界 || {}) };
        w.游走册 = { ...(w.游走册 || {}), [YUWEI]: { ...(w.游走册?.[YUWEI] || {}), at: "锦官城", inner: "醉仙楼" } };
        w.驻足锁 = { ...(w.驻足锁 || {}), [YUWEI]: PIN_LOCK };
        w[SENTINEL] = true;
        return { ...(prev || {}), 世界: w };
      },
      roomMap: (prevCache) => {
        // 与 ocWander 同源驱逐：钉位变更时清掉她在其他据点缓存里的可见副本，
        // 否则名册重建照用旧副本——人册子到了醉仙楼、影身还站在原处（Review 0002）。
        const out = { ...(prevCache || {}) };
        for (const [dist, entry0] of Object.entries(out)) {
          if (dist === "锦官城" || !entry0?.npcs) continue;
          if (entry0.npcs.some((npc) => npc?.name === YUWEI)) {
            out[dist] = { ...entry0, npcs: entry0.npcs.filter((npc) => npc?.name !== YUWEI) };
          }
        }
        return out;
      },
    };
  }
  // 任务完成/放弃/失败/从未接：只拆自己上的锁（哨兵在才动手），游走册交还 ocWander 换防
  if (owned) {
    return {
      varTree: (prev) => {
        const w = { ...(prev?.世界 || {}) };
        const locks2 = { ...(w.驻足锁 || {}) };
        delete locks2[YUWEI];
        w.驻足锁 = locks2;
        delete w[SENTINEL];
        return { ...(prev || {}), 世界: w };
      },
    };
  }
  return null;
}

// ── ②簪星落账（只升不降）──
// 判档只读 questProgress.cookHits 三条事实（过闸时 hitDishForCookReq 快照落账）：
// 段前旧菜天然不算（事实只在过闸一刻写）、FIFO 挤位不影响（快照独立于 dishes 流水）。
export function yuweiStarDishes(state) {
  const hits = state?.questProgress?.[QUEST_ID]?.cookHits || {};
  return YUWEI_COOK_STAGES.map((id) => hits[id]).filter((h) => h && Number.isFinite(h.score));
}

export function yuweiStarChanges(state) {
  const flags = state?.flags || [];
  if (!flags.includes(PIN_FLAG)) return null;
  const 灶艺 = state?.varTree?.世界?.灶艺 || {};
  if (readYuweiStars({ 世界: { 灶艺 } }).pinned.length) return null; // 幂等：已簪不重复
  const hits = yuweiStarDishes(state);
  if (hits.length < 3) return null; // 三段事实不齐不簪——正常路径三段各过闸一次恰有三条
  const scores = hits.map((h) => h.score);
  const tier = pinTierForScores(scores);
  if (!tier) return null;
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  const day = Math.floor((Number(state?.time) || 0) / 144) + 1;
  return {
    changes: {
      varTree: (prev) => {
        const w = { ...(prev?.世界 || {}) };
        const z = { ...(w.灶艺 || {}) };
        z.余味星 = awardYuweiStars({ 世界: { 灶艺: z } }, { tier, avg, day });
        w.灶艺 = z;
        return { ...(prev || {}), 世界: w };
      },
    },
    // 纯事实行（不预制叙事正文——簪星场景描写归 AI 按事实写）
    logs: [{ t: "sys", text: `  ✦ 余味星账：第${tier}星落账，三灶均分 ${Math.round(avg)}。` }],
  };
}

// ── ③大阵仗定星翼（COOK-8）──
// 呈菜四线归类（确定性初版 taxonomy，文档化待设计稿细化）：
// 汤——菜名带汤/羹/涮；小吃——名带酥/糕/饼/糖/点/果子/糍粑/醪糟或技法腌/拌/卤（冷盘小食）；
// 其余归主菜（烤炒爆煎炸炖烧的大件）。同线多道取最高分（≤3 菜大阵仗取每线最佳呈菜分）。
export function dishLineOf(dish) {
  const name = String(dish?.name || "");
  const tech = String(dish?.techniqueId || "");
  if (/汤|羹|涮/.test(name)) return "汤";
  if (/酥|糕|饼|糖|点心|小吃|果子|糍粑|醪糟|凉粉/.test(name) || ["腌", "拌", "卤"].includes(tech)) return "小吃";
  return "主菜";
}

// 酒水线：席上所上酒按品阶定分（白50/绿62/蓝72/紫82/橙90/红96）——酒无 cook.score 可考，
// 品阶是真实事实；无名品质按白计。文档化映射，非凭空造分：品阶本来就是取得难度与价值。
export const WINE_LINE_SCORE = Object.freeze({ 白: 50, 绿: 62, 蓝: 72, 紫: 82, 橙: 90, 红: 96 });
export function wineLineScore(wine) {
  const q = (typeof wine === "object" ? wine?.quality : null) || "白";
  return WINE_LINE_SCORE[q] ?? WINE_LINE_SCORE.白;
}

// 小吃甜味型事实：材料带蜜/糖/醪糟/甜或 flavorId 甜系——与 grandSweetWineApplies 的 sweet 口径同源。
const SWEET_RE = /蜜|糖|醪糟|甜|酥酪|蜂蜜/;
export function sweetSnackOf(dish) {
  const materials = Array.isArray(dish?.materials) ? dish.materials : [];
  if (materials.some((m) => SWEET_RE.test(String(m)))) return true;
  return /甜/.test(String(dish?.flavorId || "")) || SWEET_RE.test(String(dish?.name || ""));
}

// 一席四线组线：dishes（{name,score,materials,techniqueId}）+ wine 物件。
// 返回 { lines, snackTasteTags, drinkNames, drinkItems }——直接喂 yuweiGrandVerdict 的 facts。
export function composeGrandLines(dishes, wine) {
  const lines = {};
  let snackTasteTags = [];
  for (const d of dishes || []) {
    const line = dishLineOf(d);
    const score = Number(d?.score);
    if (!Number.isFinite(score) || score <= 0) continue;
    if (line === "小吃" && sweetSnackOf(d)) snackTasteTags = [...new Set([...snackTasteTags, "甜"])];
    lines[line] = Math.max(lines[line] || 0, score);
  }
  const drinkItems = wine ? [wine] : [];
  const drinkNames = wine ? [typeof wine === "object" ? wine?.name : wine].filter(Boolean) : [];
  if (wine) lines.酒水 = wineLineScore(wine);
  return { lines, snackTasteTags, drinkNames, drinkItems };
}


// 米酒配甜事实判定：席上有米酒类（名含「米酒」或青稞酒/青稞酒酿）且小吃线带甜味型——
// 只认真实事实快照（呈菜 tasteTags 与酒水名），不许拿总分倒推。
// 米酒系判定以 tags 含 "米酒" 为主（听调 COOK-7A 给米酒系成品打 tag），名字白名单仅兜底旧档。
export const RICE_WINE_NAMES = Object.freeze(["米酒", "青稞酒", "青稞酒酿", "陈年青稞酒"]);
export function grandSweetWineApplies({ drinkNames = [], drinkItems = [], snackTasteTags = [] } = {}) {
  const tagHit = (drinkItems || []).some((it) => Array.isArray(it?.tags) && it.tags.includes("米酒"));
  const nameHit = (drinkNames || []).some((n) => RICE_WINE_NAMES.some((w) => String(n || "").includes(w)));
  const sweet = (snackTasteTags || []).some((t) => ["甜", "蜜甜", "回甜"].includes(t));
  return (tagHit || nameHit) && sweet;
}

// 大阵仗判档：lines 四线实际呈菜分（各 25% 硬结构），米酒配甜成立小吃线 +10 真实消费
// SU_TANG_RICE_WINE_SWEET_BONUS。返回 { tier, avg, bonusApplied } 或 null（四线不齐不判）。
export function yuweiGrandVerdict(lines, facts = {}) {
  const bonus = grandSweetWineApplies(facts) ? SU_TANG_RICE_WINE_SWEET_BONUS : 0;
  const tier = pinTierForGrand(lines, { riceWineSweetBonus: bonus });
  if (!tier) return null;
  const adj = { ...lines };
  if (bonus) adj.小吃 = Math.min(100, Number(adj.小吃) + bonus);
  const avg = Object.values(adj).reduce((a, b) => a + Number(b), 0) / 4;
  return { tier, avg, bonusApplied: bonus };
}

// 落账（复用 awardYuweiStars——tier 只升不降语义不变）：返回 changes/logs 或 null。
// lineFacts 须为四线真实呈菜分快照（调用方负责事实来源，本函数不造假分）。
export function yuweiGrandStarChanges(state, lineFacts, facts = {}) {
  const verdict = yuweiGrandVerdict(lineFacts, facts);
  if (!verdict) return null;
  const day = Math.floor((Number(state?.time) || 0) / 144) + 1;
  return {
    changes: {
      varTree: (prev) => {
        const w = { ...(prev?.世界 || {}) };
        const z = { ...(w.灶艺 || {}) };
        z.余味星 = awardYuweiStars({ 世界: { 灶艺: z } }, { tier: verdict.tier, avg: verdict.avg, day });
        w.灶艺 = z;
        return { ...(prev || {}), 世界: w };
      },
    },
    logs: [{ t: "sys", text: `  ✦ 余味大阵仗定星：四线均分 ${Math.round(verdict.avg)}，第${verdict.tier}星落账${verdict.bonusApplied ? "（米酒配甜 +10）" : ""}。` }],
  };
}

export const questYuweiPinRule = {
  id: "quest.yuwei-pin",
  deps: (state) => [state.flags, state.questProgress],
  run(state) {
    const c = yuweiPinChanges(state);
    if (!c) return null;
    // roomMap 须在规则返回顶层（与 ocWander 同源）——塞进 changes 会被 applyResult 拒收，
    // 世界规则翻页中断，旧据点缓存副本清不掉（Review 0001）。
    const { roomMap, ...changes } = c;
    return { changes, ...(roomMap ? { roomMap } : {}) };
  },
};

export const yuweiStarRule = {
  id: "quest.yuwei-star",
  deps: (state) => [state.flags, state.questProgress],
  run(state) {
    const c = yuweiStarChanges(state);
    return c || null;
  },
};
