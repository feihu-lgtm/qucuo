// AI 生成记录的出口：withAI 每次调用结束（成功或失败）都往这里报一声，由 app 层注册的 sink
// 补上游戏时辰、时间线、人名后落盘（见 app/runtime/aiGenRecorder.js）。
// 本层不碰存储与游戏状态；没注册 sink 时什么也不做。sink 出错一律吞掉——记录是旁路，
// 绝不能让一次记账失败把正文、心账、书信的生成本身弄坏。
let sink = null;

export function setAiGenSink(fn) {
  sink = typeof fn === "function" ? fn : null;
  return () => { if (sink === fn) sink = null; };
}

export function emitAiGeneration(event) {
  if (!sink || !event) return;
  try { sink(event); } catch { /* 旁路记录失败不影响调用方 */ }
}
