// KITCHEN-3 PR-B 踢馆账（设计稿 §4.2）：击败厨侠收为常客的确定性落账。
// 挑战本体走任务系统（quest/chef-duels-1.js，requiresCook 段级下厨闸判胜负）；
// 本模块只把「任务已完成 + 阶段 cookHits 实分」誊进 世界.灶艺.踢馆 一本账——
// 纯函数、幂等、经 applyResult 落账，不另造评分、不预制正文。
// 账条目：{ won:true, score, day }——score 取过闸那道菜的 cook.score 实分（cookHits 快照）。
import { CHEF_ROSTER } from "./chefRoster.js";
import { ROVING_CHEFS } from "../../../content/quest/chef-duels-2.js";

const NAME_BY_KEY = Object.fromEntries([
  ...CHEF_ROSTER.map((c) => [c.key, c.name]),
  ...ROVING_CHEFS.map((c) => [c.key, c.name]),
]);

export const DUEL_QUEST_PREFIX = "duel_";
export const RDUEL_QUEST_PREFIX = "rduel_";
const DUEL_PREFIXES = [DUEL_QUEST_PREFIX, RDUEL_QUEST_PREFIX];
// 前缀归一：返回 { key } 或 null
function duelKeyOf(questId) {
  for (const p of DUEL_PREFIXES) if (questId.startsWith(p)) return questId.slice(p.length);
  return null;
}
export const DUEL_LEDGER_KEY = "踢馆";

// 从 questProgress 里找出「已完成、尚未誊账」的踢馆任务。
// 返回 null 表示无账可誊（幂等——已誊过的不再重写）。
export function duelLedgerChanges(state) {
  const questProgress = state?.questProgress || {};
  const ledger = state?.varTree?.世界?.灶艺?.[DUEL_LEDGER_KEY] || {};
  const pending = [];
  for (const [questId, progress] of Object.entries(questProgress)) {
    const key = duelKeyOf(questId);
    if (!key) continue;
    if (progress?.status !== "completed") continue;
    if (ledger[key]?.won) continue;
    // cookHits 快照取对决赛段（s2_duel）那一道：真实出菜实分，不回扫灶艺 dishes
    const hit = progress?.cookHits?.s2_duel || null;
    pending.push({ key, score: hit?.score ?? null });
  }
  if (!pending.length) return null;
  const day = Math.floor((Number(state?.time) || 0) / 24);
  return {
    varTree: (prev) => {
      const stove = prev?.世界?.灶艺 || {};
      const old = stove[DUEL_LEDGER_KEY] || {};
      const next = { ...old };
      for (const { key, score } of pending) {
        next[key] = { won: true, score, day };
      }
      return {
        ...prev,
        世界: { ...prev.世界, 灶艺: { ...stove, [DUEL_LEDGER_KEY]: next } },
      };
    },
  };
}

// 读账：旧档无踢馆键不炸（零迁移口径）。
export function readDuelLedger(varTree) {
  return varTree?.世界?.灶艺?.[DUEL_LEDGER_KEY] || {};
}

// 全通口径：击败数（宗师路径的厨侠线之一——设计稿三阶/五阶门槛备用）。
export function duelWonCount(varTree) {
  return Object.values(readDuelLedger(varTree)).filter((e) => e?.won).length;
}

// ── 世界规则包装（与 yuweiPin 同形状：deps 变化才跑，返 null 零写入）──
export const chefDuelLedgerRule = {
  id: "chefDuelLedger",
  deps: (state) => [state.questProgress],
  run(state) {
    const changes = duelLedgerChanges(state);
    if (!changes) return null;
    return {
      changes,
      logs: pendingLogs(state),
    };
  },
};

function pendingLogs(state) {
  const questProgress = state?.questProgress || {};
  const ledger = state?.varTree?.世界?.灶艺?.[DUEL_LEDGER_KEY] || {};
  const lines = [];
  for (const [questId, progress] of Object.entries(questProgress)) {
    const key = duelKeyOf(questId);
    if (!key) continue;
    if (progress?.status !== "completed") continue;
    if (ledger[key]?.won) continue;
    const score = progress?.cookHits?.s2_duel?.score;
    // 纯事实行（不预制正文）：分数进事实，叙事交给 AI
    lines.push({ t: "sys", text: `  ✦ 踢馆账：${NAME_BY_KEY[key] || key}守擂已破${Number.isFinite(score) ? `，出菜实分 ${Math.round(score)}` : ""}，收为常客。` });
  }
  return lines.length ? lines : null;
}
