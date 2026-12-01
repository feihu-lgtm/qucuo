// 模块级游戏运行时原语：不依赖 React 生命周期，任何地方可直接调用。
// featureCtx / hook 传参应逐步收敛到这里——游戏状态读写统一走 gameStore。
import { gameActions, gameStore } from "../../store/gameStore.js";
import { burnSquare, consumeArrival } from "../../domain/rules/map/mapSquares.js";
import { stampLogEntries } from "../../domain/rules/log/logTypes.js";
import { mergeRepeatLogs } from "../../domain/rules/log/repeatLogs.js";
import { appendTurnError } from "../../domain/rules/log/turnErrors.js";

// 当前回合的追踪编号（turnMonitor 的 turn id）。useTurn / 行动识别在回合开始时登记，
// addLog 给这段时间写进主栏的条目都盖上 tid，卷宗据此把主栏条目和全流程追踪拼成同一回合。
let activeTraceId = null;
export const setActiveTraceId = (id) => { activeTraceId = id || null; };
export const clearActiveTraceId = (id) => { if (!id || activeTraceId === id) activeTraceId = null; };
const withTraceId = (lines) => (activeTraceId && Array.isArray(lines)
  ? lines.map((line) => (line && typeof line === "object" && line.tid == null ? { ...line, tid: activeTraceId } : line))
  : lines);

// B11 修（I19 同一回合内不出现完全相同的错误日志）：按钮连点/重复结算
// 会把同一句 err 连刷 3–5 条（潜能不足实证）。在总闸处按「同时刻+t+text」去重——
// 只收 err 一类：sys 不行，help 这类玩家主动重输的指令回应本就句句相同，
// 去重会让第二次输入石沉大海（Review 实证）；desc/stat/cmd 不动（连出同文本招式合法）。
const isDedupable = (line) => line && typeof line === "object" && line.t === "err";
export const addLog = (lines) => {
  const time = gameStore.getState().time;
  const list = Array.isArray(lines) ? lines : (lines ? [lines] : []);
  const stamped = stampLogEntries(withTraceId(list), time);
  return gameActions.setLog((prev) => {
    const merged = mergeRepeatLogs(prev || [], stamped);
    if (merged) return merged;
    const out = [...(prev || [])];
    for (const line of stamped) {
      if (isDedupable(line) && out.some((e) => isDedupable(e) && e.t === line.t && e.text === line.text && e.turn === line.turn)) continue;
      out.push(line);
    }
    return out;
  });
};

// 回合失败：主栏只落一句话，同因连续失败合并成一条并计数（规则见 turnErrors.js）。
export const addTurnError = (entry) => {
  const time = gameStore.getState().time;
  const [stamped] = stampLogEntries(withTraceId([entry]), time);
  return gameActions.setLog((prev) => appendTurnError(prev || [], stamped));
};

export const applySquareOps = (ops) => {
  for (const { op, key, day } of ops) {
    if (op === "consume") consumeArrival(key, day);
    else if (op === "burn") burnSquare(key);
  }
};

// useTurn 挂载时把 act 与后台任务注册进来；hook 不再经 featureCtxRef 参数拿它。
const registered = {};
export const registerRuntime = (fns) => Object.assign(registered, fns);
export const resetRuntime = () => { for (const k of Object.keys(registered)) delete registered[k]; };

// featureCtxRef 的模块级替身：形状与 useTurn 组装的 featureCtx 一致。
// 注册值（act/jotNote/后台任务，或测试注入的替身）覆盖默认实现。
export const featureCtx = () => ({
  addLog,
  addTurnError,
  applySquareOps,
  gameActions,
  setVarTree: gameActions.setVarTree,
  ...registered,
});
