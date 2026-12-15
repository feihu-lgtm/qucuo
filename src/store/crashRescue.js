// 崩溃救援登记处：顶层出错页（ErrorBoundary rescue）据此拿到两份整局快照——
//   previous()：上一次还好的状态，即撤销点（玩家最近一次行动之前）；
//   current()：出错那一刻内存里的整局状态。
// 由 useUndo 在游戏主体挂载时登记。登记故意不在卸载时清掉：顶层出错页接住错误时
// 游戏主体已被卸下，此时仍要能读到这两份快照；页面随后一律刷新，旧登记自然作废。
let provider = null;

export function registerCrashRescue({ previous, current } = {}) {
  provider = { previous, current };
}

function safeCall(fn) {
  if (typeof fn !== "function") return null;
  try {
    const value = fn();
    return value ? structuredClone(value) : null;
  } catch {
    return null;
  }
}

export function crashRescueSnapshots() {
  if (!provider) return { previous: null, current: null };
  return { previous: safeCall(provider.previous), current: safeCall(provider.current) };
}

// 仅测试用
export function _resetCrashRescueForTest() {
  provider = null;
}
