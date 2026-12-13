// 进门开场：玩家走进某段任务锚定的地方（stage.autoOnEnter + stage.opening），
// 不用点按钮，系统先请说书人写一段开场戏——只写到局势悬停、在场的人等玩家表态；
// 写过记在 varTree.世界.任务开场，之后这一段的抉择按钮才亮出来。
// 纯叙事调用（askStoryteller），不过判官、不走回合、不推时辰，与战前过场同一路数。
import { useEffect, useRef } from "react";
import { applyResult } from "../../features/run.js";
import { featureCtx } from "../runtime/gameRuntime.js";
import { gameStore, getGameEpoch, isGameEpochStale } from "../../store/gameStore.js";
import { useSessionUi } from "../../store/sessionUiStore.js";
import { askStoryteller, hasApiKey } from "../../engine/ports/storyteller.js";
import { tidyProse } from "../../domain/rules/log/tidyProse.js";
import { markOpeningPlayed, needsOpening, openingKey, openingMessages } from "../../domain/rules/quests/sceneBridge.js";

const atStagePlace = (state, stage) => {
  const { district, inner } = stage?.requireLocation || {};
  return (!district || state.room?.name === district) && (!inner || state.innerRoomName === inner);
};

// 写一段开场并落「写过了」。玩家在等 AI 时走开了、或切了存档：什么都不写，下次进门再演。
// 没配 AI 或这次没写成：直接落「写过了」，抉择照常亮——不拿预制文字顶替开场。
export async function playQuestOpening({ addLog, ask = askStoryteller, canAsk = hasApiKey, getState = () => gameStore.getState(), commit }, quest, stage) {
  const epoch = getGameEpoch();
  const before = getState();
  if (!needsOpening(before, quest, stage) || !atStagePlace(before, stage)) return "skipped";
  const settle = () => commit((tree) => markOpeningPlayed(tree, quest, stage, getState().time));
  if (!canAsk()) { settle(); return "silent"; }
  let text = null;
  const { sys, user } = openingMessages(quest, stage, before);
  try { text = await ask(sys, user, { callLabel: "进门开场", maxTokens: 900, warmth: 0.2 }); } catch { text = null; }
  const now = getState();
  if (isGameEpochStale(epoch) || !atStagePlace(now, stage) || !needsOpening(now, quest, stage)) return "stale";
  const prose = typeof text === "string" ? text.trim() : "";
  // 写不成也落「写过了」：开场是锦上添花，不能把抉择锁死在一次网络失败上
  if (!prose) { settle(); return "failed"; }
  addLog(String(prose).split(/\n+/).filter(Boolean).map((line) => ({ t: "desc", text: `  ${tidyProse(line)}` })));
  settle();
  return "narrated";
}

export function useQuestSceneOpening({ entries, addLog }) {
  const loading = useSessionUi((s) => s.loading);
  const runningRef = useRef(null);
  useEffect(() => {
    if (loading || runningRef.current) return;
    const entry = (entries || []).find((e) => e.awaitingOpening);
    if (!entry) return;
    runningRef.current = openingKey(entry.quest, entry.stage);
    const commit = (updater) => applyResult(featureCtx(), { changes: { varTree: updater } }, { feature: "quest.opening" });
    playQuestOpening({ addLog, commit }, entry.quest, entry.stage)
      .finally(() => { runningRef.current = null; });
  }, [entries, loading, addLog]);
}
