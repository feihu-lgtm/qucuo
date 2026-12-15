import { useCallback, useEffect, useRef, useState } from "react";
import { createScheduler } from "../../engine/commands/commandScheduler.js";
import { COMMANDS } from "../../infra/commands.js";
import { HOOK_COMMANDS } from "../../engine/commands/index.js";

export function useCommandScheduler({ addLog, setQueueCount }) {
  const addLogRef = useRef(addLog);
  addLogRef.current = addLog;
  const schedulerRef = useRef(null);
  if (!schedulerRef.current) {
    schedulerRef.current = createScheduler({
      onReject: (command, running) => {
        const label = running?.label || "当前操作";
        const message = command.id === "load" || command.id === "newGame"
          ? `  ${label}尚未落盘，请稍候再${command.id === "load" ? "读取" : "开始新游戏"}。`
          : `  正在${label}，请稍候。`;
        addLogRef.current([{ t: "sys", text: message, standalone: true }]);
        return message;
      },
      // 漏登记的命令：不掀桌，主日志写一行白话原因 + 报错原文，并留 console.error 进调试包
      onUnregistered: (commandId, error) => {
        const message = `  ⚠ 程序出错：这一步要执行的动作「${commandId}」没有登记在游戏的动作登记表里，已跳过这一步，游戏照常继续。这是程序漏了登记，不是你的操作或存档的问题。报错原文：${error.message}`;
        console.error("[commandScheduler] 未登记命令，已跳过：", error);
        addLogRef.current([{ t: "sys", text: message, standalone: true }]);
        return message;
      },
      onQueue: (command, position) => {
        const label = command.meta.displayText || command.label;
        // 只在前面确实还有事没办完时提示，且不露命令名这类内部用语
        if (position > 1) addLogRef.current([{ t: "sys", text: `  （前面还有${position - 1}件事没办完，稍候。）`, standalone: true }]);
      },
    });
  }
  const scheduler = schedulerRef.current;
  const [state, setState] = useState({ running: null, queue: [], rollbackBlocked: false });

  useEffect(() => scheduler.subscribe(({ running, queue, rollbackBlocked }) => {
    setState({
      running: running ? { id: running.id, category: running.category, phase: running.phase, label: running.label } : null,
      queue,
      rollbackBlocked,
    });
    setQueueCount(queue.length);
  }), [scheduler, setQueueCount]);

  const dispatch = useCallback((commandId, fn, meta) => scheduler.dispatch(commandId, fn, meta), [scheduler]);
  const enqueue = useCallback((commandId, fn, meta) => scheduler.enqueue(commandId, fn, meta), [scheduler]);
  const clearQueue = useCallback(() => scheduler.clearQueue(), [scheduler]);
  const clearRouteQueue = useCallback(() => scheduler.clearRouteQueue(), [scheduler]);
  const stopRunning = useCallback(() => scheduler.stopRunning(), [scheduler]);
  const setPhase = useCallback((phase, trace) => scheduler.setPhase(phase, trace), [scheduler]);

  const wrapHandlers = useCallback((group, handlers) => {
    const mappings = HOOK_COMMANDS[group];
    if (!mappings) throw new Error(`No command mapping for ${group}`);
    const wrapped = {};
    for (const [key, handler] of Object.entries(handlers)) {
      if (typeof handler !== "function") {
        wrapped[key] = handler;
        continue;
      }
      const commandId = mappings[key];
      if (!commandId || !COMMANDS[commandId]) throw new Error(`Unregistered handler: ${group}.${key}`);
      if (group === "usePigeonHandlers" && key === "pigeonDelayShichen") {
        wrapped[key] = handler;
        continue;
      }
      wrapped[key] = (...args) => dispatch(commandId, () => handler(...args));
    }
    return wrapped;
  }, [dispatch]);

  return {
    dispatch,
    enqueue,
    clearQueue,
    clearRouteQueue,
    stopRunning,
    setPhase,
    wrapHandlers,
    running: state.running,
    queue: state.queue,
    rollbackBlocked: state.rollbackBlocked,
    canRun: scheduler.canRun,
    scheduler,
  };
}
