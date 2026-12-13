// 雨中朵朵的构图（纯函数，无 DOM 依赖，供 StartScreen 与 DuoduoRainLiveStage 共用）。
// 画布为原画 2720×1530（16:9）；容器矩形与形态判断沿用 yuanStageLayout（侧栏、断点完全一致），只换画幅、焦点与放大倍数：
//   · 桌面与宽屏：焦点在脸与胸之间（约原图 42% / 47%），伞面左上与背景剑客随视口自然裁切；
//   · 手机竖屏：画面顶边贴屏幕顶边，横向以脸为中线；
//   · 矮横屏：菜单在右，焦点移到左侧空区。
// 静态底图（duoduo-rain-fallback.webp，同为 16:9）与 WebGL 舞台共用同一份布局，首帧淡入时构图不跳。
import { stageMode, stageRectFor } from "./yuanStageLayout.js";

export const DUODUO_RAIN_W = 2720;
export const DUODUO_RAIN_H = 1530;
export const DUODUO_RAIN_FOCUS = Object.freeze({ x: 0.42, y: 0.47 });
const SIDE_MENU_W = (vw) => Math.min(300, 0.42 * vw); // 与 screens.css 矮横屏右列 min(300px, 42vw) 一致

// 构图里必须露出来的部位（画布坐标），测试据此核对各种视口下它们都在画面内
export const DUODUO_RAIN_KEY_POINTS = Object.freeze({
  face: Object.freeze([1040, 620]),
  leftEye: Object.freeze([945, 565]),
  chest: Object.freeze([1262, 1340]),
});

export function duoduoRainStageTarget(mode, vw) {
  if (mode === "portrait") return { zoom: 1, tx: 0.5, ty: 0, fx: 1060 / DUODUO_RAIN_W, fy: 0 };
  if (mode === "short") {
    const free = Math.max(0, vw - SIDE_MENU_W(vw) - 24);
    return { zoom: 1, tx: vw > 0 ? (free / 2) / vw : 0.5, ty: 0.5, fy: 0.52 };  // 矮屏放不大：脸与胸都要留在画内
  }
  return { zoom: 1, tx: 0.5, ty: 0.47 };
}

const clampRange = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/** 与 computeStageLayout 同一套 cover 约定：画布点 (x,y) 落在容器 (x·s + ox, y·s + oy)，偏移夹回不露边 */
export function computeDuoduoRainLayout(cw, ch, vw = cw, vh = ch, focus = DUODUO_RAIN_FOCUS) {
  const mode = stageMode(vw, vh);
  if (!(cw > 0 && ch > 0)) return { s: 1, ox: 0, oy: 0, cw: Math.max(0, cw || 0), ch: Math.max(0, ch || 0), mode };
  const { zoom, tx, ty, fx = focus.x, fy = focus.y } = duoduoRainStageTarget(mode, vw);
  const s = Math.max(cw / DUODUO_RAIN_W, ch / DUODUO_RAIN_H) * zoom;
  const dw = DUODUO_RAIN_W * s, dh = DUODUO_RAIN_H * s;
  // 画面恰好等宽 / 等高时 cw − dw 可能是 1e-13 量级的正数，最后再夹一次不让偏移为正（否则露出一条缝）
  const ox = Math.min(0, clampRange(tx * cw - fx * dw, cw - dw, 0));
  const oy = Math.min(0, clampRange(ty * ch - fy * dh, ch - dh, 0));
  return { s, ox, oy, cw, ch, mode };
}

/** 视口一步到位：容器矩形 + 布局 */
export function duoduoRainLayoutForViewport(vw, vh) {
  const rect = stageRectFor(vw, vh);
  return { rect, layout: computeDuoduoRainLayout(rect.width, rect.height, vw, vh) };
}

/** 静态底图跟随同一布局：写到首页根节点上的 CSS 变量（screens.css 的 [data-bg="duoduoRain"] 读它们） */
export function duoduoRainBgVars(layout) {
  if (!layout || !(layout.cw > 0 && layout.ch > 0)) return {};
  const r = (v) => Math.round(v * 100) / 100;
  return {
    "--duoduo-rain-bg-size": `${r(DUODUO_RAIN_W * layout.s)}px ${r(DUODUO_RAIN_H * layout.s)}px`,
    "--duoduo-rain-bg-pos": `${r(layout.ox)}px ${r(layout.oy)}px`,
  };
}
