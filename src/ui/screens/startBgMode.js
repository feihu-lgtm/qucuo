// 首页 / 创角背景的循环与随机：右下角单个「切换」按钮在开放的开局 CG 间轮换。
// 眼下浴池两张（classic、sensual）暂时下线，开放余味夜窗、雨中朵朵、苏唐黑肚子、苏唐色肚子、梅朵定妆、猫儿姑娘屋檐，见下方 BATH_CG_ENABLED。
//   · classic：元朵朵花池清雅版（默认，start-bg.png，上面叠 YuanDuoduoLiveStage 动态层）
//   · sensual：元朵朵花池另一版静态首图（start-bg-sensual.png）
//   · yuwei：余味酒楼夜窗（静态底图 start-rig-yuwei/yuwei-fallback.png，上面叠 YuweiTavernLiveStage 动态层）
//   · duoduoRain：雨中朵朵（静态底图 start-rig-duoduo-rain/duoduo-rain-fallback.webp，上面叠 DuoduoRainLiveStage 动态层）
//   · sutang：苏唐·半身观剑黑肚子定妆（默认/非色版，start-cg/sutang-black.jpg）
//   · sutangSensual：苏唐·半身观剑饕餮张口甲露腹色版（start-cg/sutang-sensual.png，不入开局随机首屏）
//   · meiduo：梅朵·高原暮风定妆（静态底图 start-cg/meiduo-dusk.jpg，上叠 MeiduoDuskLiveStage 动态层）
//   · maoerRoof：猫儿姑娘·屋檐打地鼠（静态底图 start-rig-maoer-roof/maoer-roof-fallback.webp，上叠 MaoerRoofLiveStage 动态层）
// 每次打开游戏（整页加载）由 main.jsx 调 randomizeStartBgModeOnLaunch 只在「非色」开局 CG 里随机挑一张写进存档，
// 确保默认首屏绝不直接暴露色版；同一次访问里固定不变，「切换」按钮仍可手动按顺序轮换到全部已开放 CG。
// 存 localStorage `qucuo.startBgMode`，沿用旧键与旧值：不认识的值一律退回默认。
// 读写全部 try/catch 兜底：SSR 没有 window、无痕模式或配额满时静默退回默认值，不打断首页。
// 路径一律经 Vite BASE_URL 拼接，GitHub Pages 的 /qucuo/ 子路径下照样能载入。
import { useCallback, useState } from "react";

export const START_BG_MODE_KEY = "qucuo.startBgMode";
// 数组顺序就是「切换」按钮的循环顺序（同角色先非色、后可切色）
export const START_BG_MODES = Object.freeze([
  "classic", "sensual", "yuwei", "duoduoRain", "sutang", "sutangSensual", "meiduo", "maoerRoof",
]);
// 开局浴池两张首图（classic 元朵朵花池清雅版 + 动态层、sensual 花池另一版）暂时下线（2026-12 小狐狸钦定）：
// 图、动态层与代码都留在仓库，只是不开启；改回 true 即恢复。
export const BATH_CG_ENABLED = false;
// 点「开始游戏」后的全屏开场动画（StartIntro：元朵朵花池花瓣原片）同批暂时下线：组件与视频留着，改回 true 即恢复
export const START_INTRO_ENABLED = false;
// 眼下开放的画面：浴池两张关着时是余味、雨中朵朵、苏唐黑肚子、苏唐色肚子、梅朵定妆、猫儿姑娘屋檐，「切换」按顺序循环
export const ENABLED_START_BG_MODES = Object.freeze(
  BATH_CG_ENABLED ? START_BG_MODES : ["yuwei", "duoduoRain", "sutang", "sutangSensual", "meiduo", "maoerRoof"],
);
export const SENSUAL_START_BG_MODES = Object.freeze(["sensual", "sutangSensual"]);
const SENSUAL_SET = new Set(SENSUAL_START_BG_MODES);
// 开局默认/随机首屏只从非色版本里抽，绝不在默认首屏直接暴露色版
export const LAUNCH_START_BG_MODES = Object.freeze(ENABLED_START_BG_MODES.filter((m) => !SENSUAL_SET.has(m)));
export const DEFAULT_START_BG_MODE = LAUNCH_START_BG_MODES[0];
const FILE = Object.freeze({
  classic: "start-bg.png",
  sensual: "start-bg-sensual.png",
  yuwei: "start-rig-yuwei/yuwei-fallback.png",
  duoduoRain: "start-rig-duoduo-rain/duoduo-rain-fallback.webp",
  sutang: "start-cg/sutang-black.jpg",
  sutangSensual: "start-cg/sutang-sensual.png",
  meiduo: "start-cg/meiduo-dusk.jpg",
  maoerRoof: "start-rig-maoer-roof/maoer-roof-fallback.webp",
});
const BASE = (typeof import.meta !== "undefined" && import.meta.env && import.meta.env.BASE_URL) || "/";

// 读存档里的画面：只认眼下开放的（浴池关着时旧档里的 classic / sensual 一律退回默认）
const normalize = (mode) => (ENABLED_START_BG_MODES.includes(mode) ? mode : DEFAULT_START_BG_MODE);

/** 循环里的下一个画面（只在开放的画面间轮换）；非法值视同默认 */
export function nextStartBgMode(mode) {
  const i = ENABLED_START_BG_MODES.indexOf(normalize(mode));
  return ENABLED_START_BG_MODES[(i + 1) % ENABLED_START_BG_MODES.length];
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
  if (!ENABLED_START_BG_MODES.includes(mode)) return false;
  try {
    if (typeof window === "undefined" || !window.localStorage) return false;
    window.localStorage.setItem(START_BG_MODE_KEY, mode);
    return true;
  } catch {
    return false;
  }
}

// 指名要哪张图就给哪张（游戏内瑶池 CG 仍用 classic 首图垫底，不受首页下线影响）；不认识的名字给默认
export function startBgUrl(mode, base = BASE) {
  return `${base}${FILE[mode] || FILE[DEFAULT_START_BG_MODE]}`;
}

// 背景层的内联背景图（读 BASE_URL 的只能放在 JS 里；外观在 screens.css）
export const startBgStyle = (mode, base = BASE) => ({ backgroundImage: `url('${startBgUrl(mode, base)}')` });

// 开局随机：只在非色态开局画面里等概率挑一张（rand 可注入，测试用）
export function pickLaunchStartBgMode(rand = Math.random) {
  const list = LAUNCH_START_BG_MODES;
  const r = Number(rand());
  const i = Number.isFinite(r) ? Math.min(list.length - 1, Math.max(0, Math.floor(r * list.length))) : 0;
  return list[i];
}

let launchPicked = false;
/**
 * 整页加载时调一次：随机挑一张非色开局图写进存档（写失败也照样返回挑中的那张）；同一次访问里重复调用不再重挑。
 * returning：这次整页加载是游戏内「返回主菜单」触发的刷新——不抽签，保留玩家此前选定（或开局抽到）的画面。
 */
export function randomizeStartBgModeOnLaunch(rand = Math.random, { returning = false } = {}) {
  if (launchPicked) return readStartBgMode();
  launchPicked = true;
  if (returning) return readStartBgMode();
  const mode = pickLaunchStartBgMode(rand);
  writeStartBgMode(mode);
  return mode;
}
/** 仅供测试：把“本次访问已挑过”复位 */
export function resetLaunchPickForTests() { launchPicked = false; }

// 首页用：当前模式 + 选定某一态（同时写回 localStorage；写失败也照样切，只是不记住）+ 循环到下一态
export function useStartBgMode() {
  const [mode, setMode] = useState(readStartBgMode);
  const choose = useCallback((next) => {
    if (!ENABLED_START_BG_MODES.includes(next)) return;
    writeStartBgMode(next);
    setMode(next);
  }, []);
  const cycle = useCallback(() => choose(nextStartBgMode(mode)), [mode, choose]);
  return [mode, choose, cycle];
}
