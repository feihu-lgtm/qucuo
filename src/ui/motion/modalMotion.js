// ModalShell 锚点展开与取消类收回（Top 10 第 6 项，模式 f）的纯计算部分。
// 只对 backdrop="soft" 的短菜单、且只在桌面（指针精确）生效；其余调用方不受影响。
import { EASE_CONTINUITY, durationOf, reducedMotion } from "./prefs.js";

export const EXIT_FACTOR = 0.75;
export const ANCHOR_TTL = 600;

export function isFinePointer(win = typeof window === "undefined" ? undefined : window) {
  try {
    return Boolean(win?.matchMedia?.("(pointer: fine)")?.matches);
  } catch {
    return false;
  }
}

export function shouldAnchor({ backdrop, win } = {}) {
  return backdrop === "soft" && isFinePointer(win);
}

// 触发元素中心相对面板左上角的偏移，作为 transform-origin。
export function anchorOrigin(anchor, panelRect) {
  if (!anchor || !panelRect) return null;
  return {
    x: Math.round(anchor.left + anchor.width / 2 - panelRect.left),
    y: Math.round(anchor.top + anchor.height / 2 - panelRect.top),
  };
}

export function exitDuration({ win } = {}) {
  if (reducedMotion(win)) return durationOf("--cont-rm", { win });
  return Math.round(durationOf("--cont-menu", { win }) * EXIT_FACTOR);
}

// 外框沿原路缩回锚点（origin 已由进场写在面板上），不透明度在 60% 处归零；减少动态效果下只淡出。
export function exitKeyframes({ win } = {}) {
  if (reducedMotion(win)) return [{ opacity: 1 }, { opacity: 0 }];
  return [
    { opacity: 1, transform: "none", offset: 0 },
    { opacity: 0, offset: 0.6 },
    { opacity: 0, transform: "scale(0.92)", offset: 1 },
  ];
}

export function exitOptions({ win } = {}) {
  return {
    duration: exitDuration({ win }),
    easing: reducedMotion(win) ? "linear" : EASE_CONTINUITY,
    fill: "forwards",
    id: "cont-modal-exit",
  };
}
