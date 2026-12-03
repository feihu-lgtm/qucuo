// FLIP 与选定标记（墨线/胶囊）的通用实现。只动 transform 与 opacity。
// 约定：
//   · First 只在事件处理函数里量（capture），存进模块级 Map，不依赖即将卸载的组件局部变量；
//   · Last 在 useLayoutEffect 里量并立即 play；
//   · 动画中途再触发时，先读当前帧（getBoundingClientRect / 计算 transform）作新起点，再取消旧动画，
//     不允许直接 cancel() 造成闪回；
//   · 本文件不 import React、store 或 domain，只认 DOM 节点。
import { EASE_CONTINUITY, reducedMotion, durationOf } from "./prefs.js";

const ANIMATION_PREFIX = "cont-";
const firstRects = new Map();

export function measure(el) {
  if (!el || typeof el.getBoundingClientRect !== "function") return null;
  const r = el.getBoundingClientRect();
  return { left: r.left, top: r.top, width: r.width, height: r.height, at: Date.now() };
}

export function runningContinuity(el) {
  if (!el || typeof el.getAnimations !== "function") return [];
  return el.getAnimations().filter((a) => typeof a.id === "string" && a.id.startsWith(ANIMATION_PREFIX));
}

// 读当前视觉矩形（含进行中的 transform），再取消本层动画。
export function takeOver(el) {
  const rect = measure(el);
  for (const animation of runningContinuity(el)) animation.cancel();
  return rect;
}

export function capture(key, el) {
  const rect = takeOver(el);
  if (rect) firstRects.set(key, rect);
  return rect;
}

export function consumeCapture(key, ttl = 600, now = Date.now()) {
  const rect = firstRects.get(key);
  firstRects.delete(key);
  if (!rect || now - rect.at > ttl) return null;
  return rect;
}

// 由起止矩形算出反向变换；宽高为 0 时缩放取 1，避免除零。
export function invert(first, last) {
  if (!first || !last) return null;
  const sx = last.width ? first.width / last.width : 1;
  const sy = last.height ? first.height / last.height : 1;
  return { dx: first.left - last.left, dy: first.top - last.top, sx, sy };
}

export function isNegligible(inv, epsilon = 0.5) {
  if (!inv) return true;
  return Math.abs(inv.dx) < epsilon && Math.abs(inv.dy) < epsilon
    && Math.abs(inv.sx - 1) < 0.005 && Math.abs(inv.sy - 1) < 0.005;
}

export function play(el, first, { token = "--cont-move", easing = EASE_CONTINUITY, keyboard = false, win } = {}) {
  if (!el || typeof el.animate !== "function" || !first) return null;
  for (const animation of runningContinuity(el)) animation.cancel();
  const last = measure(el);
  const inv = invert(first, last);
  if (isNegligible(inv)) return null;
  const duration = durationOf(token, { keyboard, win });
  if (duration <= 0) return null;
  if (reducedMotion(win)) {
    return el.animate([{ opacity: 0 }, { opacity: 1 }], { duration, easing: "linear", id: `${ANIMATION_PREFIX}fade` });
  }
  return el.animate(
    [
      { transformOrigin: "top left", transform: `translate(${inv.dx}px, ${inv.dy}px) scale(${inv.sx}, ${inv.sy})` },
      { transformOrigin: "top left", transform: "none" },
    ],
    { duration, easing, id: `${ANIMATION_PREFIX}flip` },
  );
}

// ── 选定标记（模式 g）──────────────────────────────────────────────────
// 标记元素的静止态由 CSS 写成 translateX(var(xVar)) scaleX(var(sVar))，其中 sVar = 宽度 / base（默认 --ink-x / --ink-s）。
// 本函数先把终态写进变量，再用 Element.animate 从起点播到终点；动画结束后回到变量所写的静止态。

export function parseMatrix(transform) {
  const text = String(transform || "").trim();
  if (!text || text === "none") return { scaleX: 1, translateX: 0 };
  const m2 = text.match(/^matrix\(([^)]+)\)$/);
  if (m2) {
    const v = m2[1].split(",").map(Number);
    return { scaleX: v[0], translateX: v[4] };
  }
  const m3 = text.match(/^matrix3d\(([^)]+)\)$/);
  if (m3) {
    const v = m3[1].split(",").map(Number);
    return { scaleX: v[0], translateX: v[12] };
  }
  return null;
}

// 读标记此刻的视觉位置（进行中的动画也算），返回 { x, w }，并取消本层动画。
export function currentMarker(el, base = 100, win = typeof window === "undefined" ? undefined : window) {
  if (!el) return null;
  let parsed = null;
  try {
    parsed = win?.getComputedStyle ? parseMatrix(win.getComputedStyle(el).transform) : null;
  } catch {
    parsed = null;
  }
  for (const animation of runningContinuity(el)) animation.cancel();
  if (!parsed) return null;
  return { x: parsed.translateX, w: parsed.scaleX * base };
}

const frame = (x, w, base, scaleY = 1) => `translateX(${x}px) scaleX(${w / base})${scaleY === 1 ? "" : ` scaleY(${scaleY})`}`;

// 前缘先到、后缘跟进：在 offset 0.4 处前缘已抵终点，后缘只走了 15%，同时压扁 6%；终点不超调。
export function markerKeyframes(prev, next, base = 100) {
  const prevRight = prev.x + prev.w;
  const nextRight = next.x + next.w;
  const forward = next.x >= prev.x;
  const midLeft = forward ? prev.x + (next.x - prev.x) * 0.15 : next.x;
  const midRight = forward ? nextRight : prevRight + (nextRight - prevRight) * 0.15;
  return [
    { transform: frame(prev.x, prev.w, base), offset: 0 },
    { transform: frame(midLeft, Math.max(0, midRight - midLeft), base, 0.94), offset: 0.4 },
    { transform: frame(next.x, next.w, base), offset: 1 },
  ];
}

export function slideMarker(el, prev, next, {
  base = 100, token = "--cont-pill", keyboard = false, animate = true, win, xVar = "--ink-x", sVar = "--ink-s",
} = {}) {
  if (!el || !next) return null;
  for (const animation of runningContinuity(el)) animation.cancel();
  el.style.setProperty(xVar, `${next.x}px`);
  el.style.setProperty(sVar, String(next.w / base));
  if (!animate || !prev || typeof el.animate !== "function") return null;
  if (Math.abs(prev.x - next.x) < 0.5 && Math.abs(prev.w - next.w) < 0.5) return null;
  if (reducedMotion(win)) return null; // 减少动态效果：标记直接落位，不做位移
  const duration = durationOf(token, { keyboard, win });
  if (duration <= 0) return null;
  return el.animate(markerKeyframes(prev, next, base), {
    duration,
    easing: EASE_CONTINUITY,
    id: `${ANIMATION_PREFIX}marker`,
  });
}
