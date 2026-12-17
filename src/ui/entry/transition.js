// 首页 → 开始游戏 / 设置的转场（水墨晕开）。
// ─────────────────────────────────────────────────────────────
// 点下菜单项：选中项转金、金线扫过；其余项依次带虚化向左飘散，标题上浮虚化；
// 点击处荡出两圈金色涟漪，一团带软边的墨晕以点击处为圆心铺满全屏
//（「设置」晕开的是设置同款压暗夜窗 CG 并缓推到原大，「开始游戏」晕开的是夜色）。
// 墨晕铺满需要 START_LEAVE_MS；同时预取游戏分块，两样都好了再用 transition 挂载游戏，
// 期间首页（已被墨晕盖满）一直留着，不闪「载入中」也不露游戏画面。
// 落地：开始游戏由一层夜色从中心散开露出下一屏（BOOT_VEIL_MS）；设置由同一张 CG 的舞台接手、面板浮起。
// 关设置：面板沉下、画面向中心墨收（SETTINGS_STAGE_LEAVE_MS），首页从夜色里浮现、菜单依次回位。
// 时长与 screens.css「首页转场」一节一致；减少动效时不等。
import { prefersReducedMotion } from "../../utils/viewport.js";

export { settingsBackdropStyle } from "./backdrop.js";

export const START_LEAVE_MS = 680;
export const SETTINGS_STAGE_LEAVE_MS = 440;
export const BOOT_VEIL_MS = 620;

// 设置面板分块的唯一入口：OverlayHost 的 lazy 与首页预取共用，保证是同一个模块。
export const loadSettingsPanel = () => import("../screens/SettingsPanel.jsx");

export function transitionDelay(ms) {
  return prefersReducedMotion() ? 0 : ms;
}

export function waitMs(ms) {
  return new Promise((resolve) => { setTimeout(resolve, ms); });
}

// 墨晕圆心：点击元素的中心（视口坐标）；拿不到就取屏幕中心。
export function bloomOrigin(event) {
  const rect = event?.currentTarget?.getBoundingClientRect?.();
  if (rect && (rect.width || rect.height)) {
    return { x: Math.round(rect.left + rect.width / 2), y: Math.round(rect.top + rect.height / 2) };
  }
  const w = typeof window !== "undefined" ? window.innerWidth : 0;
  const h = typeof window !== "undefined" ? window.innerHeight : 0;
  return { x: Math.round(w / 2), y: Math.round(h / 2) };
}

// 圆心到视口最远角的距离：墨晕恰好铺满 / 墨收恰好从满屏开始，动画全程都在可见范围内推进。
export function farthestCorner(x, y) {
  const w = typeof window !== "undefined" ? window.innerWidth : 0;
  const h = typeof window !== "undefined" ? window.innerHeight : 0;
  return Math.ceil(Math.max(Math.hypot(x, y), Math.hypot(w - x, y), Math.hypot(x, h - y), Math.hypot(w - x, h - y)));
}

// 视口中心（墨收、夜色散开的圆心）到四角的距离。
export function centerReach(yRatio = 0.5) {
  const w = typeof window !== "undefined" ? window.innerWidth : 0;
  const h = typeof window !== "undefined" ? window.innerHeight : 0;
  return farthestCorner(w / 2, h * yRatio);
}
