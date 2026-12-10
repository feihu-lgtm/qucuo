// 首页元朵朵花池的 WebGL 动态层（Live2D 式 ArtMesh：软胸呼吸、左臂 FK、右臂石栏 IK、水波流场、眨眼、
// 84 朵独立浮花、前景落花、点击涟漪）。叠在 StartScreen 静态不色首图之上，首帧画好才淡入，零白屏。
// 以下任一情况不画动态层、露出下面的静态 start-bg.png：系统要求减少动态效果、没有 WebGL 或上下文创建失败、
// 资源加载出错。切到别的画面（active=false）或页面不可见时停 rAF 并暂停水池视频，同时摘掉 document 监听；
// 卸载时释放全部 GPU / 视频资源。
// 互动只听首页背景上的点按：按钮、链接、开关、菜单、弹窗上的点击一律放行，从不 preventDefault。
// 两块画布（WebGL + 2D 叠层）由引擎在容器里现建现删；外观在 screens.css（.start-live-stage*），
// 不写内联样式，正式首页不出现任何调试信息。
import React, { useEffect, useRef, useState } from "react";
import { createLiveStageEngine } from "./yuanStageEngine.js";
import { hasWebGL } from "./yuanStageGL.js";
import { clientToCanvas, stageDpr } from "./yuanStageLayout.js";
import { prefersReducedMotion, subscribeReducedMotion } from "../../utils/viewport.js";

const BASE = (typeof import.meta !== "undefined" && import.meta.env && import.meta.env.BASE_URL) || "/";

// 这些元素上的点按归它们自己，舞台不接
export const STAGE_IGNORE_SELECTOR = [
  "button", "a", "input", "select", "textarea", "label", "summary",
  "[role=\"button\"]", "[role=\"link\"]", "[role=\"switch\"]", "[role=\"group\"]", "[role=\"dialog\"]", "[aria-modal=\"true\"]",
  ".start-screen-menu", ".start-screen-load-panel", ".start-bg-toggle", ".start-screen-footer", ".start-screen-corner-status", ".start-intro",
].join(", ");

/** 点按是否落在首页背景（标题空白、侧栏空白、露出的画面）上 */
export function isStageBackgroundTarget(target) {
  if (!target || typeof target.closest !== "function") return false;
  if (!target.closest(".start-screen-root")) return false;
  return !target.closest(STAGE_IGNORE_SELECTOR);
}

const pageVisible = () => typeof document === "undefined" || document.visibilityState !== "hidden";
const currentDpr = () => stageDpr(typeof window !== "undefined" ? window.devicePixelRatio : 1);

// isTarget：哪些点按归舞台（出涟漪）。缺省是首页口径；专属 CG 里传自己的判定（K7 小尾巴：CG 空白处点按也出涟漪）
export default function YuanDuoduoLiveStage({ active = true, layout = null, mobile = false, createEngine = createLiveStageEngine, isTarget = isStageBackgroundTarget }) {
  const isTargetRef = useRef(isTarget);
  isTargetRef.current = isTarget;
  const supported = createEngine !== createLiveStageEngine || hasWebGL();
  const [phase, setPhase] = useState(() => (prefersReducedMotion() ? "reduced" : supported ? "live" : "fallback"));
  const [ready, setReady] = useState(false);
  const hostRef = useRef(null), engineRef = useRef(null);
  const activeRef = useRef(active), layoutRef = useRef(layout), mobileRef = useRef(mobile);
  const enabled = phase === "live";

  // 先同步最新 props 到 ref，再由下面的主 effect 建引擎时读取（effect 按声明顺序执行）
  useEffect(() => {
    layoutRef.current = layout;
    if (engineRef.current && layout) engineRef.current.setLayout(layout, currentDpr());
  }, [layout]);
  useEffect(() => { mobileRef.current = mobile; }, [mobile]); // 只在建引擎时取一次，转屏不重载
  useEffect(() => {
    activeRef.current = active;
    if (engineRef.current) engineRef.current.setActive(active);
  }, [active]);

  // 系统「减少动态效果」中途打开 / 关闭：立刻停用或恢复
  useEffect(() => subscribeReducedMotion((reduced) => {
    setReady(false);
    setPhase(reduced ? "reduced" : supported ? "live" : "fallback");
  }), [supported]);

  useEffect(() => {
    if (!enabled) return undefined;
    let disposed = false;
    const engine = createEngine({
      host: hostRef.current,
      base: BASE,
      mobile: mobileRef.current,
      onReady: () => { if (!disposed) setReady(true); },
      onFail: () => { if (!disposed) { setReady(false); setPhase("fallback"); } },
    });
    if (!engine) {
      // 上下文创建失败：下一拍切到静态回退（不在 effect 体里同步 setState）
      const id = setTimeout(() => { if (!disposed) setPhase("fallback"); }, 0);
      return () => { disposed = true; clearTimeout(id); };
    }
    engineRef.current = engine;
    engine.setActive(activeRef.current); // 页面可见性由下面的监听 effect 在激活时报给引擎
    if (layoutRef.current) engine.setLayout(layoutRef.current, currentDpr());

    if (typeof engine.load === "function") engine.load();

    return () => {
      disposed = true;
      engine.dispose();
      engineRef.current = null;
    };
  }, [enabled, createEngine]);

  // document 监听只在本舞台是当前画面时挂着：切到别的画面（另一版静态首图、余味夜窗）立刻摘掉，
  // 首页同一时刻只有一个舞台在跑 rAF、在听指针。每次激活（含首次）先报一次页面可见性
  useEffect(() => {
    const engine = engineRef.current;
    if (!enabled || !active || !engine) return undefined;
    engine.setVisible(pageVisible());
    const onVisibility = () => engine.setVisible(pageVisible());
    const toCanvas = (e) => {
      const host = hostRef.current, L = layoutRef.current;
      if (!host || !L || !isTargetRef.current(e.target)) return null;
      const r = host.getBoundingClientRect();
      if (!(r.width > 0 && r.height > 0)) return null;
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return null;
      return clientToCanvas(L, r, e.clientX, e.clientY);
    };
    const onDown = (e) => {
      const p = toCanvas(e);
      if (p) engine.pointer("down", p[0], p[1], e.pointerType || "mouse");
    };
    const onMove = (e) => {
      if (e.pointerType && e.pointerType !== "mouse") return;
      const p = toCanvas(e);
      if (p) engine.pointer("move", p[0], p[1], "mouse");
    };
    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("pointerdown", onDown, { passive: true });
    document.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("pointermove", onMove);
    };
  }, [enabled, active, createEngine]);

  const state = enabled ? (ready ? "live" : "loading") : phase;
  return (
    <div
      ref={hostRef}
      className="entry-backdrop start-live-stage"
      data-state={state}
      data-active={active ? "true" : "false"}
      data-ready={enabled && ready ? "true" : "false"}
      aria-hidden="true"
    />
  );
}
