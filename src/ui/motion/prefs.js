// 空间结构层的偏好与时长读取（纯 DOM，不依赖 React、store 或 domain）。
// 时长以 tokens.css 的 --cont-* 为唯一来源；读不到（非浏览器环境、令牌缺失）时回落到下表，
// 下表数值须与 tokens.css 桌面档保持一致。

export const CONT_DEFAULTS = Object.freeze({
  "--cont-full": 380,
  "--cont-menu": 280,
  "--cont-pill": 280,
  "--cont-move": 240,
  "--cont-stagger": 25,
  "--cont-rm": 150,
});

export const KEYBOARD_FACTOR = 0.6;
export const EASE_CONTINUITY = "cubic-bezier(0.32, 0.72, 0, 1)";
export const EASE_INPLACE = "cubic-bezier(0.45, 0, 0.55, 1)";

const REDUCE_QUERY = "(prefers-reduced-motion: reduce)";

function defaultWindow() {
  return typeof window === "undefined" ? undefined : window;
}

export function reducedMotion(win = defaultWindow()) {
  try {
    return Boolean(win?.matchMedia?.(REDUCE_QUERY)?.matches);
  } catch {
    return false;
  }
}

// "280ms" → 280；"0.3s" → 300；无法解析返回 null。
export function parseDuration(value) {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  const text = String(value ?? "").trim();
  const match = text.match(/^(-?\d*\.?\d+)(ms|s)?$/);
  if (!match) return null;
  const n = Number(match[1]);
  if (!Number.isFinite(n)) return null;
  return match[2] === "s" ? n * 1000 : n;
}

export function readToken(token, win = defaultWindow()) {
  try {
    const root = win?.document?.documentElement;
    const raw = root && win.getComputedStyle ? win.getComputedStyle(root).getPropertyValue(token) : "";
    const parsed = parseDuration(raw);
    if (parsed != null) return parsed;
  } catch {
    // 读取失败走缺省值
  }
  return CONT_DEFAULTS[token] ?? null;
}

// 取某一档时长：减少动态效果时一律返回 --cont-rm；键盘触发乘 0.6。
export function durationOf(token, { keyboard = false, win = defaultWindow() } = {}) {
  if (reducedMotion(win)) return readToken("--cont-rm", win) ?? CONT_DEFAULTS["--cont-rm"];
  const base = readToken(token, win);
  if (base == null) return 0;
  return Math.round(keyboard ? base * KEYBOARD_FACTOR : base);
}
