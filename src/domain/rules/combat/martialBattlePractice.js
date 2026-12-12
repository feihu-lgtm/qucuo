// PR B4 战斗收尾练功（设计稿第二章）：战后按本场战报统计一次，经 applyPractice 落账，杜绝回合回滚双记。
// 出过招 → 最常用外功 +1；挨打或架招 → 硬功 +0.5；闪身成功 → 轻功、耳功各 +0.5；看破生效 → 眼功 +0.5；
// 卸劲反手生效 → 软功 +0.5；获胜 → 最常用外功再 +1。各项一场至多记一次，受练功日硬顶约束。
import { MOVE_TYPE } from "./moveTypes.js";
import { artOfMove } from "../../data/kungfu/martialMapping.js";
import { applyPractice } from "./martialPractice.js";

// 战报条目 → 玩家这一侧的 { move, tag, result }：单挑条目带 playerMove（玩家恒为 A）；
// 团战条目带 actor/target（玩家 id 为 "player"）；条目可能嵌套成数组或 { lines } 分组
function playerViews(battleLog) {
  const out = [];
  const walk = (entry) => {
    if (!entry) return;
    if (Array.isArray(entry)) { entry.forEach(walk); return; }
    if (typeof entry !== "object") return;
    if (Array.isArray(entry.lines)) entry.lines.forEach(walk);
    if (Array.isArray(entry.turnLog)) entry.turnLog.forEach(walk); // 车轮战日志：{ round, turnLog: [...] }
    const result = entry.result;
    if (entry.playerMove) out.push({ move: entry.playerMove, tag: "A", result: result || {} });
    else if (entry.actor?.id === "player") out.push({ move: entry.actor.move, tag: "A", result: result || {} });
    else if (entry.target?.id === "player") out.push({ move: entry.target.move, tag: "B", result: result || {} });
  };
  walk(battleLog);
  return out;
}

// 纯统计：返回 { dims, arts } 增量（未登记战报细节的自动战斗，至少按玩家攻招记出招）
export function battlePracticeDelta(battleLog, { outcome, fallbackMoves = [] } = {}) {
  const views = playerViews(battleLog);
  const artCount = new Map();
  const flags = { hit: false, dodge: false, crit: false, soft: false };
  for (const { move, tag, result } of views) {
    if (move?.type === MOVE_TYPE.ATTACK) {
      const k = artOfMove(move);
      if (k) artCount.set(k, (artCount.get(k) || 0) + 1);
    }
    if ((result[`damageTo${tag}`] || 0) > 0 || move?.type === MOVE_TYPE.DEFENSE) flags.hit = true;
    if (result[`dodgeSuccess${tag}`]) flags.dodge = true;
    if (result[`crit${tag}`]) flags.crit = true;
    if ((result[`softCounter${tag}`] || 0) > 0) flags.soft = true;
  }
  if (!artCount.size) {
    const atk = (fallbackMoves || []).find((m) => m?.type === MOVE_TYPE.ATTACK);
    const k = atk ? artOfMove(atk) : null;
    if (k && (views.length || outcome)) artCount.set(k, 1);
  }
  const dims = {};
  const arts = {};
  const top = [...artCount.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  if (top) arts[top] = outcome === "win" ? 2 : 1;
  if (flags.hit) dims.硬功 = 0.5;
  if (flags.dodge) { dims.轻功 = 0.5; dims.耳功 = 0.5; }
  if (flags.crit) dims.眼功 = 0.5;
  if (flags.soft) dims.软功 = 0.5;
  return { dims, arts };
}

export function applyBattlePractice(state, battleLog, { outcome, fallbackMoves } = {}) {
  const delta = battlePracticeDelta(battleLog, { outcome, fallbackMoves });
  if (!Object.keys(delta.dims).length && !Object.keys(delta.arts).length) return null;
  return applyPractice(state, { ...delta, source: "战斗", feature: "duel" });
}
