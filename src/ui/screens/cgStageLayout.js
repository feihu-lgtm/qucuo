// 静态开局 CG（苏唐黑肚子/色肚子、梅朵高原暮风、猫儿姑娘屋檐）的焦点锁定构图（纯函数，无 DOM 依赖）。
// 沿用 yuanStageLayout 的容器矩形与断点口径（桌面右侧铺开、手机竖屏顶边贴顶居脸、矮横屏避开右侧菜单列）。
import { stageMode, stageRectFor } from "./yuanStageLayout.js";

export const SUTANG_CG_W = 1536;
export const SUTANG_CG_H = 1024;
export const MEIDUO_CG_W = 2000;
export const MEIDUO_CG_H = 1333;
export const MAOER_CG_W = 1536;
export const MAOER_CG_H = 1024;

const SIDE_MENU_W = (vw) => Math.min(300, 0.42 * vw);
const clampRange = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export const SUTANG_KEY_POINTS = Object.freeze({
  swordTip: Object.freeze([307, 20]),
  face: Object.freeze([522, 276]),
  chest: Object.freeze([690, 540]),
  belly: Object.freeze([750, 720]),
});

export const MEIDUO_KEY_POINTS = Object.freeze({
  ornament: Object.freeze([510, 107]),
  face: Object.freeze([610, 273]),
  bust: Object.freeze([700, 866]),
  thistle: Object.freeze([260, 1040]),
});

// 猫儿姑娘趴在屋脊后：焦点在脸与竖起的爪子之间，右侧留给月亮雪山
const MAOER_KEY_POINTS = Object.freeze({
  face: Object.freeze([575, 420]),
  paw: Object.freeze([289, 470]),
});

const PRESETS = Object.freeze({
  sutang: Object.freeze({
    w: SUTANG_CG_W,
    h: SUTANG_CG_H,
    focus: Object.freeze({ x: 0.42, y: 0.45 }),
    portraitFx: 0.36,
    shortFx: 0.35,
    shortFy: 0.28,
  }),
  // 猫儿姑娘趴在屋脊后：焦点在脸（575,420）与竖起的爪子之间，右侧留给月亮雪山
  maoerRoof: Object.freeze({
    w: MAOER_CG_W,
    h: MAOER_CG_H,
    // 焦点落在脸（MAOER_KEY_POINTS.face）偏左一点，给竖起的爪子留位置
    focus: Object.freeze({ x: Math.round((MAOER_KEY_POINTS.face[0] / MAOER_CG_W - 0.014) * 100) / 100, y: 0.45 }),
    portraitFx: 0.33,
    shortFx: 0.34,
    shortFy: 0.32,
  }),
  meiduo: Object.freeze({
    w: MEIDUO_CG_W,
    h: MEIDUO_CG_H,
    focus: Object.freeze({ x: 0.42, y: 0.45 }),
    portraitFx: 0.31,
    shortFx: 0.31,
    shortFy: 0.26,
  }),
});

export function cgStageTarget(presetKey, mode, vw) {
  const p = PRESETS[presetKey];
  if (mode === "portrait") return { zoom: 1, tx: 0.5, ty: 0, fx: p.portraitFx, fy: 0 };
  if (mode === "short") {
    const free = Math.max(0, vw - SIDE_MENU_W(vw) - 24);
    return { zoom: 1, tx: vw > 0 ? (free / 2) / vw : 0.5, ty: 0.35, fx: p.shortFx, fy: p.shortFy };
  }
  return { zoom: 1, tx: 0.5, ty: 0.45, fx: p.focus.x, fy: p.focus.y };
}

export function computeCgLayout(presetKey, cw, ch, vw = cw, vh = ch) {
  const p = PRESETS[presetKey];
  const mode = stageMode(vw, vh);
  if (!(cw > 0 && ch > 0)) return { s: 1, ox: 0, oy: 0, cw: Math.max(0, cw || 0), ch: Math.max(0, ch || 0), mode };
  const { zoom, tx, ty, fx, fy } = cgStageTarget(presetKey, mode, vw);
  const s = Math.max(cw / p.w, ch / p.h) * zoom;
  const dw = p.w * s;
  const dh = p.h * s;
  const ox = Math.min(0, clampRange(tx * cw - fx * dw, cw - dw, 0));
  const oy = Math.min(0, clampRange(ty * ch - fy * dh, ch - dh, 0));
  return { s, ox, oy, cw, ch, mode };
}

export function cgBgVars(prefix, w, h, layout) {
  if (!layout || !(layout.cw > 0 && layout.ch > 0)) return {};
  const r = (v) => Math.round(v * 100) / 100;
  return {
    [`--${prefix}-bg-size`]: `${r(w * layout.s)}px ${r(h * layout.s)}px`,
    [`--${prefix}-bg-pos`]: `${r(layout.ox)}px ${r(layout.oy)}px`,
  };
}

export function sutangLayoutForViewport(vw, vh) {
  const rect = stageRectFor(vw, vh);
  return { rect, layout: computeCgLayout("sutang", rect.width, rect.height, vw, vh) };
}

export function meiduoLayoutForViewport(vw, vh) {
  const rect = stageRectFor(vw, vh);
  return { rect, layout: computeCgLayout("meiduo", rect.width, rect.height, vw, vh) };
}

export function maoerLayoutForViewport(vw, vh) {
  const rect = stageRectFor(vw, vh);
  return { rect, layout: computeCgLayout("maoerRoof", rect.width, rect.height, vw, vh) };
}

export const sutangBgVars = (layout) => cgBgVars("sutang", SUTANG_CG_W, SUTANG_CG_H, layout);
export const meiduoBgVars = (layout) => cgBgVars("meiduo", MEIDUO_CG_W, MEIDUO_CG_H, layout);
export const maoerBgVars = (layout) => cgBgVars("maoer", MAOER_CG_W, MAOER_CG_H, layout);
