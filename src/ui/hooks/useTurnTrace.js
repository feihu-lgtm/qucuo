// 界面读全流程追踪（turnMonitor）的唯一入口：状态灯和卷宗都从这里订阅，
// 界面层对 infra 的直连只留这一处。持久化的 AI 生成记录也经 turnMonitor 的转出口从这里读。
import { useEffect, useState, useSyncExternalStore } from "react";
import { PHASE, PROMPT_KEEP_TURNS, formatTurnStatus, getAiGenRecords, getAiGenVersion, getAiPrompt, subscribeAiGen, turnMonitor } from "../../infra/turnMonitor.js";

// getAiPrompt：读一次调用的提示词全文（底稿展开、复制时按需读，不一次拉全）
export { PHASE, PROMPT_KEEP_TURNS, formatTurnStatus, getAiPrompt };

export function useTurnTrace() {
  return useSyncExternalStore(turnMonitor.subscribe, turnMonitor.getSnapshot, turnMonitor.getSnapshot);
}

// AI 生成记录（只取这份存档时间线上的）。enabled 为假时不读库——卷宗没切到「生成」就不花这份力气。
export function useAiGenRecords({ lineage, currentTurn, enabled = true } = {}) {
  const version = useSyncExternalStore(subscribeAiGen, getAiGenVersion, getAiGenVersion);
  const [records, setRecords] = useState([]);
  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    getAiGenRecords({ lineage, currentTurn }).then((rows) => { if (alive) setRecords(rows); }, () => {});
    return () => { alive = false; };
  }, [enabled, version, lineage, currentTurn]);
  return enabled ? records : [];
}
