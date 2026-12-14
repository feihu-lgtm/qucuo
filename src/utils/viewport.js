// 设备判断的唯一来源（路线图 U5）。
// ---------------------------------------------------------------------------
// 断点表写在 tokens.css 顶部注释与 --bp-* 变量里；这里的常量必须与之一致，
// viewport.test.js 会核对。JS 里任何地方要问"是不是手机""是不是竖屏手机"，
// 一律调这里（UI 组件用 ui/hooks/useViewport.js 包好的 hook），不再各写
// innerWidth < 768 或 matchMedia。store / app 层不能依赖 ui，所以纯函数放在 utils。

// 手机：视口宽度 ≤ 767px（与 mobile.css 的 @media (max-width: 767px) 一致）。
export const PHONE_MAX_WIDTH = 767;

export function isMobileWidth(width) {
  return typeof width === "number" && width <= PHONE_MAX_WIDTH;
}

export function readViewport() {
  if (typeof window === "undefined") return { width: 0, height: 0, isMobile: false, isPortraitPhone: false };
  const width = window.innerWidth;
  const height = window.innerHeight;
  const isMobile = isMobileWidth(width);
  return { width, height, isMobile, isPortraitPhone: isMobile && height > width };
}

export function isMobileViewport() {
  return readViewport().isMobile;
}

export function subscribeViewport(onChange) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("resize", onChange);
  window.addEventListener("orientationchange", onChange);
  return () => {
    window.removeEventListener("resize", onChange);
    window.removeEventListener("orientationchange", onChange);
  };
}

// 粗指针（触屏为主的设备）：首页动态花池据此启用移动端性能档（落花上限 5）。
export function prefersCoarsePointer() {
  return typeof window !== "undefined"
    && typeof window.matchMedia === "function"
    && window.matchMedia("(pointer: coarse)").matches;
}

// 订阅「减少动态效果」开关的中途变化，回调参数为当前是否要求减少；返回取消订阅函数。
export function subscribeReducedMotion(onChange) {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return () => {};
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (!mq || typeof mq.addEventListener !== "function") return () => {};
  const handler = () => onChange(!!mq.matches);
  mq.addEventListener("change", handler);
  return () => mq.removeEventListener("change", handler);
}

// 系统是否设了「减少动态效果」：数值滚动等用 JS 驱动的动效据此直接跳到终值（CSS 动效由 tokens.css 统一处理）。
export function prefersReducedMotion() {
  return typeof window !== "undefined"
    && typeof window.matchMedia === "function"
    && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// 添加到主屏幕后以独立窗口运行（没有浏览器地址栏与底部工具条）：iOS 认 navigator.standalone，
// 其余浏览器认 display-mode。回调参数为当前是否独立窗口；返回取消订阅函数。
export function isStandaloneDisplay() {
  if (typeof window === "undefined") return false;
  if (window.navigator?.standalone === true) return true;
  return typeof window.matchMedia === "function" && window.matchMedia("(display-mode: standalone)").matches;
}

export function subscribeStandaloneDisplay(onChange) {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return () => {};
  const mq = window.matchMedia("(display-mode: standalone)");
  if (!mq || typeof mq.addEventListener !== "function") return () => {};
  const handler = () => onChange(isStandaloneDisplay());
  mq.addEventListener("change", handler);
  return () => mq.removeEventListener("change", handler);
}
