// 余味酒楼夜窗的构图（纯函数，无 DOM 依赖，供 StartScreen 与 YuweiTavernLiveStage 共用）。
// 画布同为 1248×832，容器矩形与形态判断沿用 yuanStageLayout（侧栏、断点完全一致），只换焦点与各形态的放大倍数：
//   · 焦点是余味的脸、唇边的竹箸尖与掌托下巴之间（约原图 50% / 33%），左右夹住银鱼发簪与执箸的手，下方是栏杆玉佩；
//   · 手机竖屏：画面顶边贴屏幕顶边（oy = 0），人物纵向位置只由放大倍数决定。余味画面下首页标题收成一行小题
//     （screens.css 的 [data-scene="yuwei"] 规则），高屏放大 1.15 让银鱼发簪落到小题之下、唇边竹箸落在主菜单之上；
//     矮竖屏放不下就不放大，优先保脸与竹箸。底部栏杆玉佩随视口自然裁切。
//   · 矮横屏：菜单在右，焦点移到左侧空区，脸落在标题与页脚之间，发簪在标题右侧。
// 静态底图（yuwei-fallback.png，同为 3:2）与 WebGL 舞台共用同一份布局，首帧淡入时构图不跳。
import { STAGE_W, STAGE_H, stageMode, stageRectFor } from "./yuanStageLayout.js";

export const YUWEI_FOCUS = Object.freeze({ x: 0.5, y: 0.33 });
const SIDE_MENU_W = (vw) => Math.min(300, 0.42 * vw); // 与 screens.css 矮横屏右列 min(300px, 42vw) 一致

// 构图里必须露出来的部位（画布坐标），测试据此核对各种视口下它们都在画面内、不贴边
export const YUWEI_KEY_POINTS = Object.freeze({
  face: Object.freeze([635, 255]),
  hairpin: Object.freeze([560, 92]),
  chopstickTip: Object.freeze([600, 335]),
  chopstickHand: Object.freeze([455, 423]),
  pendant: Object.freeze([668, 700]),
});

// 手机竖屏横向居中的画布 x：脸、发簪、唇边竹箸三者的中线（偏左一点，把执箸的手多留一些）
const PORTRAIT_FOCUS_X = 615 / STAGE_W;

/** 手机竖屏按屏高取放大倍数：高屏（≥ 780）1.15、中等（≥ 700）1.1、矮屏不放大 */
export function yuweiPortraitZoom(vh) {
  if (vh >= 780) return 1.15;
  if (vh >= 700) return 1.1;
  return 1;
}

/** 各形态的放大倍数、焦点在容器中的目标位置（0–1），fx / fy 可覆盖默认焦点 */
export function yuweiStageTarget(mode, vw, vh = 0) {
  if (mode === "portrait") return { zoom: yuweiPortraitZoom(vh), tx: 0.5, ty: 0, fx: PORTRAIT_FOCUS_X, fy: 0 }; // 顶边贴顶
  if (mode === "short") {
    const free = Math.max(0, vw - SIDE_MENU_W(vw) - 24);
    return { zoom: 1.1, tx: vw > 0 ? (free / 2) / vw : 0.5, ty: 0.5 };
  }
  if (mode === "wide") return { zoom: 1, tx: 0.5, ty: 0.45 };
  return { zoom: 1, tx: 0.5, ty: 0.45 };
}

const clampRange = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/** 与 computeStageLayout 同一套 cover 约定：画布点 (x,y) 落在容器 (x·s + ox, y·s + oy)，偏移夹回不露边 */
export function computeYuweiLayout(cw, ch, vw = cw, vh = ch, focus = YUWEI_FOCUS) {
  const mode = stageMode(vw, vh);
  if (!(cw > 0 && ch > 0)) return { s: 1, ox: 0, oy: 0, cw: Math.max(0, cw || 0), ch: Math.max(0, ch || 0), mode };
  const { zoom, tx, ty, fx = focus.x, fy = focus.y } = yuweiStageTarget(mode, vw, vh);
  const s = Math.max(cw / STAGE_W, ch / STAGE_H) * zoom;
  const dw = STAGE_W * s, dh = STAGE_H * s;
  const ox = clampRange(tx * cw - fx * dw, cw - dw, 0);
  const oy = clampRange(ty * ch - fy * dh, ch - dh, 0);
  return { s, ox, oy, cw, ch, mode };
}

/** 视口一步到位：容器矩形 + 布局 */
export function yuweiLayoutForViewport(vw, vh) {
  const rect = stageRectFor(vw, vh);
  return { rect, layout: computeYuweiLayout(rect.width, rect.height, vw, vh) };
}

/** 余味静态底图跟随同一布局：写到首页根节点上的 CSS 变量（screens.css 的 [data-bg="yuwei"] 读它们） */
export function yuweiBgVars(layout) {
  if (!layout || !(layout.cw > 0 && layout.ch > 0)) return {};
  const r = (v) => Math.round(v * 100) / 100;
  return {
    "--yuwei-bg-size": `${r(STAGE_W * layout.s)}px ${r(STAGE_H * layout.s)}px`,
    "--yuwei-bg-pos": `${r(layout.ox)}px ${r(layout.oy)}px`,
  };
}
