// 首页 / 创角背景的「色 / 不色」两版切换（元朵朵花池首图，两张都是 1536×1024 无损原件）。
// 存 localStorage `qucuo.startBgMode`：classic（默认，不色版 start-bg.png）/ sensual（色版 start-bg-sensual.png）。
// 读写全部 try/catch 兜底：SSR 没有 window、无痕模式或配额满时静默退回默认值，不打断首页。
// 路径一律经 Vite BASE_URL 拼接，GitHub Pages 的 /qucuo/ 子路径下照样能载入。
import { useCallback, useState } from "react";

export const START_BG_MODE_KEY = "qucuo.startBgMode";
export const START_BG_MODES = Object.freeze(["classic", "sensual"]);
export const DEFAULT_START_BG_MODE = "classic";
const FILE = Object.freeze({ classic: "start-bg.png", sensual: "start-bg-sensual.png" });
const BASE = (typeof import.meta !== "undefined" && import.meta.env && import.meta.env.BASE_URL) || "/";

export function readStartBgMode() {
  try {
    if (typeof window === "undefined" || !window.localStorage) return DEFAULT_START_BG_MODE;
    const v = window.localStorage.getItem(START_BG_MODE_KEY);
    return START_BG_MODES.includes(v) ? v : DEFAULT_START_BG_MODE;
  } catch {
    return DEFAULT_START_BG_MODE;
  }
}

export function writeStartBgMode(mode) {
  if (!START_BG_MODES.includes(mode)) return false;
  try {
    if (typeof window === "undefined" || !window.localStorage) return false;
    window.localStorage.setItem(START_BG_MODE_KEY, mode);
    return true;
  } catch {
    return false;
  }
}

export function startBgUrl(mode, base = BASE) {
  return `${base}${FILE[START_BG_MODES.includes(mode) ? mode : DEFAULT_START_BG_MODE]}`;
}

// 背景层的内联背景图（读 BASE_URL 的只能放在 JS 里；外观在 screens.css）
export const startBgStyle = (mode, base = BASE) => ({ backgroundImage: `url('${startBgUrl(mode, base)}')` });

// 首页用：当前模式 + 切换（同时写回 localStorage；写失败也照样切，只是不记住）
export function useStartBgMode() {
  const [mode, setMode] = useState(readStartBgMode);
  const choose = useCallback((next) => {
    if (!START_BG_MODES.includes(next)) return;
    writeStartBgMode(next);
    setMode(next);
  }, []);
  return [mode, choose];
}
