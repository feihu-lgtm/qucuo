// KITCHEN-3 余味评鉴游历线·世界规则两翼（Review/调度两轮退回修）：
//   ①questYuweiPinRule——任务 active 期间把余味钉在锦官城·醉仙楼（复用 游走册+驻足锁
//     现有机制，非平行驻留）；激活判据读 questProgress 实际 active 状态——放弃/失败/完成
//     一律解钉。锁只写一次（固定锁值），时间推进不再重复写 varTree。
//   ②yuweiStarRule——s3 达成（quest_yuwei1_pin 落旗）时判档簪星：只读任务事实
//     questProgress.yuwei_1_pingjian.cookHits（三段过闸时落账的命中菜快照），不回扫
//     dishes——段前旧菜不算、FIFO 20 挤不掉。tier 只升不降、pinned FIFO 20、幂等。
// 两翼皆确定性纯函数，无 AI；logs 只出事实行，叙事正文归 AI。
import { awardYuweiStars, pinTierForScores, readYuweiStars } from "./chefRoster.js";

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
