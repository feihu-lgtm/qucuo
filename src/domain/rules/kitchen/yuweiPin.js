// KITCHEN-3 余味评鉴游历线·世界规则两翼（Review/调度 03:40 退回双修）：
//   ①questYuweiPinRule——任务激活期把余味（游走冒险者 adv_yu_wei）钉在锦官城·醉仙楼，
//     复用现有 游走册+驻足锁 机制（rendezvous/ocWander 同一套，不另造平行驻留）；
//     任务了结即解钉还她游走自由。pinOwned 哨兵键确保只拆自己上的锁。
//   ②yuweiStarRule——s3 达成（quest_yuwei1_pin 落旗）时按灶艺账里三段达标菜的
//     真实出菜分数（cookMeal 实际 cook.score 落账 seq）取头四高分判档，
//     经 awardYuweiStars 落 世界.灶艺.余味星——tier 只升不降，pinned FIFO 20。
// 两翼皆确定性纯函数，无 AI；AI 失败零状态变化天然成立。
import { awardYuweiStars, pinTierForScores, readYuweiStars } from "./chefRoster.js";

const YUWEI = "余味";
const PIN_FLAG = "quest_yuwei1_pin";
const MET_FLAG = "quest_yuwei1_met";
const SENTINEL = "余味驻留";
const PIN_LOCK = 99999;

// 三段达标灶位（与 quest/yuwei-1.js requiresCook 同源——改任务先改这里，测试锁一致性）
export const YUWEI_COOK_SPOTS = [
  { district: "打箭炉", inner: "大锅庄总号·灶房" },
  { district: "焚风渡", inner: "烈火铜锅肆·灶房" },
  { district: "锦官城", inner: "醉仙楼·后厨" },
];

const has = (flags, f) => (flags || []).includes(f);

// ── ①任务期驻留 ──
export function yuweiPinChanges(state) {
  const flags = state?.flags || [];
  const active = has(flags, MET_FLAG) && !has(flags, PIN_FLAG);
  const world = state?.varTree?.世界 || {};
  const registry = world.游走册 || {};
  const locks = world.驻足锁 || {};
  const owned = !!world[SENTINEL];
  const time = Number(state?.time) || 0;

  if (active) {
    const cur = registry[YUWEI] || {};
    const needReg = cur.at !== "锦官城" || cur.inner !== "醉仙楼";
    const needLock = (locks[YUWEI] ?? -1) < time + PIN_LOCK - 1;
    if (!needReg && !needLock && owned) return null;
    return {
      varTree: (prev) => {
        const w = { ...(prev?.世界 || {}) };
        w.游走册 = { ...(w.游走册 || {}), [YUWEI]: { ...(w.游走册?.[YUWEI] || {}), at: "锦官城", inner: "醉仙楼" } };
        w.驻足锁 = { ...(w.驻足锁 || {}), [YUWEI]: time + PIN_LOCK };
        w[SENTINEL] = true;
        return { ...(prev || {}), 世界: w };
      },
    };
  }
  // 任务了结（或从未开始）：只拆自己上的锁，游走册交还 ocWander 次日换防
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
// 达标菜：三处灶位任一、分数有限即计入；取最高四颗判档（pinTierForScores 恰要 4 颗求均值）。
// 灶艺账 dishes 元素 { seq, district, inner, score }（#857 同账）。
export function yuweiStarChanges(state) {
  const flags = state?.flags || [];
  if (!has(flags, PIN_FLAG)) return null;
  const 灶艺 = state?.varTree?.世界?.灶艺 || {};
  if (灶艺.余味星?.pinned?.length) return null; // 已簪过——只升不降账的幂等闸（重进/复读不重复簪）
  const dishes = 灶艺.dishes || [];
  const qualified = dishes.filter((d) =>
    YUWEI_COOK_SPOTS.some((s) => s.district === d.district && (!s.inner || s.inner === d.inner))
    && Number.isFinite(d.score));
  const top4 = qualified.map((d) => d.score).sort((a, b) => b - a).slice(0, 4);
  if (top4.length < 4) return null; // 真章不足四灶不簪——段位链本应三灶齐备+压轴，缺则等候
  const tier = pinTierForScores(top4);
  if (!tier) return null;
  const avg = top4.reduce((a, b) => a + b, 0) / 4;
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
    logs: [{ t: "sys", text: `  ✦ 余味鬓边取下一支鱼尾银簪，为灶上簪星——食评录第${tier}星（四灶均分 ${Math.round(avg)}）。` }],
  };
}

export const questYuweiPinRule = {
  id: "quest.yuwei-pin",
  deps: (state) => [state.flags, state.time],
  run(state) {
    const c = yuweiPinChanges(state);
    return c ? { changes: c } : null;
  },
};

export const yuweiStarRule = {
  id: "quest.yuwei-star",
  deps: (state) => [state.flags],
  run(state) {
    const c = yuweiStarChanges(state);
    return c || null;
  },
};
