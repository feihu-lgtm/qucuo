// AI 生成记录的装配：把 withAI 报上来的每次调用，配上当时的游戏状态（时辰、地点、时间线、
// 认识的人）整理成一条记录（buildAiGenRecord），连同这次的提示词全文一起交给持久层落盘
// （提示词另存、只留最近 40 个回合，见 infra/aiGenLog.js）。
// 持久化函数由调用方注入（useTurn 经 turnMonitor 的转出口拿到 addAiGenRecord），
// 本模块不直连 infra，便于单测。
import { gameStore } from "../../store/gameStore.js";
import { setAiGenSink } from "../../engine/ports/aiGenSink.js";
import { buildAiGenRecord } from "../../domain/rules/log/aiGenRecord.js";

export function installAiGenRecorder(persist, { getState = () => gameStore.getState(), now = () => Date.now() } = {}) {
  if (typeof persist !== "function") return () => {};
  return setAiGenSink((event) => {
    const record = buildAiGenRecord(event, getState(), { now: now() });
    if (record) void Promise.resolve(persist(record, event.prompt ? { prompt: event.prompt } : {})).catch(() => {});
  });
}
