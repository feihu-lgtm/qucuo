// 首页 / 创角背景的三态循环：右下角单个「切换」按钮按 classic → sensual → yuwei → classic 顺序轮换。
//   · classic：元朵朵花池清雅版（默认，start-bg.png，上面叠 YuanDuoduoLiveStage 动态层）
//   · sensual：元朵朵花池另一版静态首图（start-bg-sensual.png）
//   · yuwei：余味酒楼夜窗（静态底图 start-rig-yuwei/yuwei-fallback.png，上面叠 YuweiTavernLiveStage 动态层）
// 存 localStorage `qucuo.startBgMode`，沿用旧键与旧值：旧档里的 classic / sensual 照常读回，
// 不认识的值（含更早版本写坏的值）一律退回默认 classic。
// 读写全部 try/catch 兜底：SSR 没有 window、无痕模式或配额满时静默退回默认值，不打断首页。
// 路径一律经 Vite BASE_URL 拼接，GitHub Pages 的 /qucuo/ 子路径下照样能载入。
import { useCallback, useState } from "react";

export const START_BG_MODE_KEY = "qucuo.startBgMode";
// 数组顺序就是「切换」按钮的循环顺序
export const START_BG_MODES = Object.freeze(["classic", "sensual", "yuwei"]);
export const DEFAULT_START_BG_MODE = "classic";
const FILE = Object.freeze({
  classic: "start-bg.png",
  sensual: "start-bg-sensual.png",
  yuwei: "start-rig-yuwei/yuwei-fallback.png",
});
const BASE = (typeof import.meta !== "undefined" && import.meta.env && import.meta.env.BASE_URL) || "/";

const normalize = (mode) => (START_BG_MODES.includes(mode) ? mode : DEFAULT_START_BG_MODE);

/** 循环里的下一个画面；非法值视同默认，下一个就是 sensual */
export function nextStartBgMode(mode) {
  const i = START_BG_MODES.indexOf(normalize(mode));
  return START_BG_MODES[(i + 1) % START_BG_MODES.length];
}

export function readStartBgMode() {
  try {
    if (typeof window === "undefined" || !window.localStorage) return DEFAULT_START_BG_MODE;
    return normalize(window.localStorage.getItem(START_BG_MODE_KEY));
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
  return `${base}${FILE[normalize(mode)]}`;
}

// 背景层的内联背景图（读 BASE_URL 的只能放在 JS 里；外观在 screens.css）
export const startBgStyle = (mode, base = BASE) => ({ backgroundImage: `url('${startBgUrl(mode, base)}')` });

// 首页用：当前模式 + 选定某一态（同时写回 localStorage；写失败也照样切，只是不记住）+ 循环到下一态
export function useStartBgMode() {
  const [mode, setMode] = useState(readStartBgMode);
  const choose = useCallback((next) => {
    if (!START_BG_MODES.includes(next)) return;
    writeStartBgMode(next);
    setMode(next);
  }, []);
  const cycle = useCallback(() => choose(nextStartBgMode(mode)), [mode, choose]);
  return [mode, choose, cycle];
}
