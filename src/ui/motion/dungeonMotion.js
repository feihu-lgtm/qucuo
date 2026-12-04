// 地宫两处原位动效（Top 10 第 7、9 项）的纯计算与落位：迷雾格游标、日志尾窗。只读写 DOM，不引入 React、store 或 domain。

// 游标只在同一张图里换格时滑动；首帧、换图（重探新图、结算后再入）、无当前格时静态落位。
export function shouldSlideCursor(prev, next) {
  if (!prev || !next) return false;
  if (prev.map !== next.map) return false;
  if (prev.current == null || next.current == null) return false;
  return prev.current !== next.current;
}

// 写游标终点。滑动靠 CSS 的 transform 过渡（中途再走一步时从当前帧接着走）；静态落位时挂 data-static 关掉过渡。
export function placeCursor(el, pos, animate) {
  if (!el || !pos) return;
  if (animate) el.removeAttribute("data-static");
  else el.setAttribute("data-static", "on");
  el.style.setProperty("--fx", `${pos.x}px`);
  el.style.setProperty("--fy", `${pos.y}px`);
  el.setAttribute("data-on", "on");
}

// 日志尾窗：最后 n 行，各带它在全量日志里的绝对下标，作为稳定的 React key。
export function tailRows(lines, n = 5) {
  const list = Array.isArray(lines) ? lines : [];
  const start = Math.max(0, list.length - n);
  return list.slice(start).map((line, i) => ({ index: start + i, line }));
}

// 日志被换成一份新的（重开一趟、结算后再入）：新窗起点落到旧窗起点之前，或整份变短。
export function isTailReset(prev, next) {
  if (!Array.isArray(prev) || !prev.length || !Array.isArray(next) || !next.length) return false;
  return next[0].index < prev[0].index || next[next.length - 1].index < prev[prev.length - 1].index;
}

// 上一窗里有、这一窗里没有的行（被新行挤出窗口的旧行）；日志被换新时不算挤出。
export function droppedRows(prev, next) {
  if (!Array.isArray(prev) || !prev.length) return [];
  if (isTailReset(prev, next)) return [];
  const kept = new Set((next || []).map((r) => r.index));
  return prev.filter((r) => !kept.has(r.index));
}
