// 首页 ⇄ 设置的转场。
// ─────────────────────────────────────────────────────────────
// 从首页点「设置」：菜单向左收起，设置那张压暗的 CG 直接在首页上淡入（START_LEAVE_MS），
// 同时预取游戏主体与设置面板两个分块。游戏在后台挂载期间画面停在这张 CG 上，不黑屏。
// 游戏以「只开设置」的方式挂载后，舞台垫的也是同一张 CG（不渲染游戏画面），
// 设置遮罩在相同画面上淡入看不出变化，只见面板浮起。
// 关设置时：面板沉下、CG 退回夜色（SETTINGS_STAGE_LEAVE_MS），首页从夜色里淡入。
// 时长与 screens.css「首页 ⇄ 设置转场」一节的动画一致；减少动效时不等。
import { prefersReducedMotion } from "../../utils/viewport.js";
import { readStartBgMode, startBgStyle } from "./startBgMode.js";

export const START_LEAVE_MS = 240;
export const SETTINGS_STAGE_LEAVE_MS = 220;

// 设置面板分块的唯一入口：OverlayHost 的 lazy 与首页预取共用，保证是同一个模块。
export const loadSettingsPanel = () => import("./SettingsPanel.jsx");

export function transitionDelay(ms) {
  return prefersReducedMotion() ? 0 : ms;
}

export function waitMs(ms) {
  return new Promise((resolve) => { setTimeout(resolve, ms); });
}

// 设置遮罩的底：首页同款 CG + 夜色压暗（--settings-dim），两层叠在同一个 background-image 里。
// 设置面板、只开设置的舞台、首页上的预铺层三处共用，画面才能无缝衔接。
export function settingsBackdropStyle(mode = readStartBgMode()) {
  const { backgroundImage } = startBgStyle(mode);
  return { backgroundImage: `linear-gradient(var(--settings-dim), var(--settings-dim)), ${backgroundImage}` };
}
