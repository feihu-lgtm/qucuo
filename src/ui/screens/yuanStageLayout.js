// 首页元朵朵花池舞台的构图与坐标换算（纯函数，无 DOM 依赖，供 StartScreen 与 YuanDuoduoLiveStage 共用）。
// 舞台画布固定 1248×832（与 public/start-rig/ 实拆素材一致），按 cover 铺满背景容器：
//   · 桌面（侧栏在）：容器从侧栏右缘铺开，与 screens.css 的 .start-screen-backdrop 规则一致；
//   · 手机竖屏：铺满全屏并放大一档，把焦点（元朵朵脸与上身，约原图 48.5% / 36%）锁到标题与菜单之间的空当；
//   · 矮横屏：菜单靠右，焦点移到左侧空区。
// 静态底图（start-bg.png / start-bg-sensual.png）与 WebGL 舞台共用同一份布局，首帧淡入时构图不跳。
import { prefersCoarsePointer } from "../../utils/viewport.js";

export const STAGE_W = 1248;
export const STAGE_H = 832;
export const STAGE_FOCUS = Object.freeze({ x: 0.485, y: 0.36 });

// 与 screens.css 断点一致：手机 ≤767px；矮横屏高 ≤520px；桌面侧栏宽 min(400px, 100%)
export const PHONE_MAX = 767;
export const SHORT_LANDSCAPE_MAX_H = 520;
export const SIDE_PANEL_W = 400;
const SIDE_MENU_W = (vw) => Math.min(300, 0.42 * vw); // 矮横屏右侧菜单列宽，与 CSS min(300px, 42vw) 一致

/** 容器形态：desktop（侧栏在）/ portrait（手机竖屏）/ short（矮横屏）/ wide（窄而不矮的横屏或平板全屏） */
export function stageMode(vw, vh) {
  if (!(vw > 0 && vh > 0)) return "desktop";
  if (vw > vh && vh <= SHORT_LANDSCAPE_MAX_H) return "short";
  if (vw <= PHONE_MAX) return vh >= vw ? "portrait" : "wide";
  return "desktop";
}

/** 背景容器在视口中的矩形：桌面侧栏在时从侧栏右缘铺开（镜像 screens.css 的媒体查询） */
export function stageRectFor(vw, vh) {
  const sidePanel = vw >= 768 && (vh > SHORT_LANDSCAPE_MAX_H || vh >= vw);
  const left = sidePanel ? Math.min(SIDE_PANEL_W, vw) : 0;
  return { left, top: 0, width: Math.max(0, vw - left), height: Math.max(0, vh) };
}

/** 各形态的放大倍数与焦点在容器中的目标位置（0–1） */
export function stageTarget(mode, vw) {
  if (mode === "portrait") return { zoom: 1.12, tx: 0.5, ty: 0.4 };
  if (mode === "short") {
    const free = Math.max(0, vw - SIDE_MENU_W(vw) - 24);
    return { zoom: 1.15, tx: vw > 0 ? (free / 2) / vw : 0.5, ty: 0.55 };
  }
  return { zoom: 1, tx: 0.5, ty: 0.5 };
}

const clampRange = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/**
 * 焦点锁定的 cover 布局。cw/ch：容器尺寸；vw/vh：视口尺寸（决定形态）。
 * 返回 { s, ox, oy, cw, ch, mode }：画布点 (x,y) 落在容器内 (x·s + ox, y·s + oy)。
 * 偏移会被夹回 [容器 − 画面, 0]，保证任何尺寸下都铺满、不露边。
 */
export function computeStageLayout(cw, ch, vw = cw, vh = ch, focus = STAGE_FOCUS) {
  const mode = stageMode(vw, vh);
  if (!(cw > 0 && ch > 0)) return { s: 1, ox: 0, oy: 0, cw: Math.max(0, cw || 0), ch: Math.max(0, ch || 0), mode };
  const { zoom, tx, ty } = stageTarget(mode, vw);
  const s = Math.max(cw / STAGE_W, ch / STAGE_H) * zoom;
  const dw = STAGE_W * s, dh = STAGE_H * s;
  const ox = clampRange(tx * cw - focus.x * dw, cw - dw, 0);
  const oy = clampRange(ty * ch - focus.y * dh, ch - dh, 0);
  return { s, ox, oy, cw, ch, mode };
}

/** 视口一步到位：容器矩形 + 布局 */
export function layoutForViewport(vw, vh) {
  const rect = stageRectFor(vw, vh);
  return { rect, layout: computeStageLayout(rect.width, rect.height, vw, vh) };
}

/** 容器内坐标 → 1248×832 画布坐标（点击涟漪、推花、轻推身体都靠它） */
export function containerToCanvas(layout, x, y) {
  return [(x - layout.ox) / layout.s, (y - layout.oy) / layout.s];
}

/** 视口坐标（clientX/Y）→ 画布坐标；rect 为容器的 getBoundingClientRect() */
export function clientToCanvas(layout, rect, clientX, clientY) {
  return containerToCanvas(layout, clientX - (rect.left || 0), clientY - (rect.top || 0));
}

/** 画布坐标 → 容器坐标（测试与 overlay 对齐用） */
export function canvasToContainer(layout, x, y) {
  return [x * layout.s + layout.ox, y * layout.s + layout.oy];
}

/** 静态底图跟随同一布局：返回写到首页根节点上的 CSS 变量（背景层用 var(--start-bg-size/pos)） */
export function stageBgVars(layout) {
  if (!layout || !(layout.cw > 0 && layout.ch > 0)) return {};
  const r = (v) => Math.round(v * 100) / 100;
  return {
    "--start-bg-size": `${r(STAGE_W * layout.s)}px ${r(STAGE_H * layout.s)}px`,
    "--start-bg-pos": `${r(layout.ox)}px ${r(layout.oy)}px`,
  };
}

/** 浏览器有没有 WebGL（只看构造器，不建上下文）：首页据此决定要不要去拉动态层分块 */
export function webglAvailable() {
  return typeof window !== "undefined" && typeof window.WebGLRenderingContext !== "undefined";
}

/** 窄屏或粗指针（手机 / 平板触屏）启用移动端性能档（落花上限 5）。coarse 可注入，测试用 */
export function isMobileStage(vw, coarse) {
  if (vw > 0 && vw <= PHONE_MAX) return true;
  if (typeof coarse === "boolean") return coarse;
  try {
    return prefersCoarsePointer();
  } catch {
    return false;
  }
}

/** WebGL 绘制缓冲的像素比：上限 2，3x 屏手机不按 3 倍跑满 GPU */
export function stageDpr(dpr) {
  const d = Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
  return Math.min(d, 2);
}
