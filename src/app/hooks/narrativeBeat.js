// 公共「叙事先行」通道——全游戏只此一套（AGENTS 第 4 条，仓库主人统一律）。
// 序：过闸（feature 纯函数预裁）→ 切档守卫/undo 快照 → AI 叙事 → isStale/最新状态重裁 →
// 成功才 applyResult 落账（扣钱、发奖、推进）；AI 失败或空正文零落账，只一行系统提示。
// 预制文字只作提示词，不得直接进正文。
// 消费方：本地任务（useQuestPanel.narrateLocalStage）、地宫事件（dungeonBeat）、
// 后续节日赛事（U9 narrateFestivalBeat）、风月服务（WO-27B/C）——都走这一个编排。
import { applyResult } from "../../features/run.js";
import { featureCtx } from "../runtime/gameRuntime.js";

export const UNDO_CLEARED_TEXT = "  这一步与期间的其他操作交错，无法单独撤销。";

// adjudicate: () => feature result（用最新状态纯函数重裁，返回 { changes, logs?, narrationPrompt? }）
// narrate:    (pre) => Promise<{ ok, narrated? }> —— 调用方决定走 act（整回合）还是 withAI（beat）
// failText:   AI 失败/空正文时的系统提示；notYetText: 重裁落空时的系统提示
// apply:      可选覆盖落账方式（测试用）；默认 applyResult(featureCtx(), post)
// pureNarration: narrate 只调 AI、不经 act 整回合写账（金蛋/节日）——撤销隔离可用当下快照
export async function narrateBeat({
  addLog,
  captureUndo,
  adjudicate,
  narrate,
  failText,
  notYetText,
  apply,
  pureNarration = false,
}) {
  const pre = adjudicate();
  // feature 自报「无闸可守」（changes 字段缺失）——按 feature 自己的结果直接落，不拦。
  if (!pre.changes) return (apply || ((r) => applyResult(featureCtx(), r)))(pre);
  if (!Object.keys(pre.changes).length) {
    addLog([{ t: "sys", text: notYetText }]);
    return;
  }
  // undo 快照在叙事前捕获（F3）——回滚点内容是玩家动手之前，撤销后叙事与状态同回行动前。
  // 优先 deferred 变体：内容照前捕，但只在落账成功一刻进槽——飞行期间回滚仍撤销上一动作，
  // 失败/drop/重裁落空根本没进槽（与 discard 等价）；无 deferred 的旧 captureUndo 走 discard 兜底。
  // 飞行期间别的动作改写过槽/别的事务在飞：install 按保守判定改捕落账前快照或清槽（见 useUndo）。
  const capture = captureUndo?.deferred || captureUndo;
  const undoHandle = capture ? capture() : null;
  // finally release 兜底撤在飞登记（含抛错）；不动槽。
  try {
    const r = await narrate(pre);
    // drop：叙事飞行期间切档/对象已陈旧（换了房、退了屏）——整条丢弃，
    // 不落账也不写系统提示（写进新场景只会让玩家摸不着头脑）。
    if (r?.drop) { undoHandle?.discard?.(); return; }
    if (!r?.ok || r.narrated === false) {
      undoHandle?.discard?.();
      addLog([{ t: "sys", text: failText }]);
      return;
    }
    // 最新状态重裁——叙事飞行期间状态可能已变（钱被花掉、人走茶凉），闸按当下重算。
    const post = adjudicate();
    if (!post.changes || !Object.keys(post.changes).length) {
      undoHandle?.discard?.();
      addLog([{ t: "sys", text: notYetText }]);
      return;
    }
    const undoMode = undoHandle?.install?.({ isolate: true, pureNarration });
    const out = (apply || ((res) => applyResult(featureCtx(), res)))(post);
    if (undoMode === "cleared") addLog([{ t: "sys", text: UNDO_CLEARED_TEXT }]);
    return out;
  } catch (error) {
    undoHandle?.discard?.();
    throw error;
  } finally {
    undoHandle?.release?.();
  }
}
