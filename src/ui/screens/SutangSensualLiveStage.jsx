// 首页「苏唐·半身观剑」色版的 WebGL 动态层（头部随视线微转、马尾与长发摆动、耳坠与红丝带轻晃、呼吸、胸甲下沿与腹部中间的软体，
// 左手短剑随手呼吸、刃上反光，帷幕轻摆、酥油灯火苗跳动、香尘上浮，背景视差）。叠在 StartScreen 的苏唐色版静态底图（start-cg/sutang-sensual.png）之上，
// 与底图同一构图、同一焦点锁定布局（cgStageLayout 的 sutang），首帧画好才淡入，零白屏。
// 以下任一情况不画动态层、露出下面的静态底图：系统要求减少动态效果、没有 WebGL 或上下文创建失败、资源加载出错、上下文中途丢失。
// 与其他舞台的隔离：引擎只在 active（当前画面就是苏唐色版）时存在，切走的同一拍就 dispose，切回再新建。
// 互动只听首页背景上的点按与悬停：按钮、链接、开关、菜单、弹窗上的点击一律放行，从不 preventDefault。
import React, { useEffect, useRef, useState } from "react";
import { createSutangSensualStageEngine } from "./sutangSensualStageEngine.js";
import { clientToCanvas, stageDpr, webglAvailable } from "./yuanStageLayout.js";
import { prefersReducedMotion, subscribeReducedMotion } from "../../utils/viewport.js";

const BASE = (typeof import.meta !== "undefined" && import.meta.env && import.meta.env.BASE_URL) || "/";

// 这些元素上的点按归它们自己，舞台不接（与其他舞台同一份名单，各自一份免得分块互相拖带）
const SUTANG_SENSUAL_IGNORE_SELECTOR = [
  "button", "a", "input", "select", "textarea", "label", "summary",
  "[role=\"button\"]", "[role=\"link\"]", "[role=\"switch\"]", "[role=\"group\"]", "[role=\"dialog\"]", "[aria-modal=\"true\"]",
  ".start-screen-menu", ".start-screen-load-panel", ".start-bg-toggle", ".start-screen-footer", ".start-screen-corner-status", ".start-intro",
].join(", ");

/** 点按是否落在首页背景（标题空白、侧栏空白、露出的画面）上 */
function isSutangSensualBackgroundTarget(target) {
  if (!target || typeof target.closest !== "function") return false;
  if (!target.closest(".start-screen-root")) return false;
  return !target.closest(SUTANG_SENSUAL_IGNORE_SELECTOR);
}

const pageVisible = () => typeof document === "undefined" || document.visibilityState !== "hidden";
const currentDpr = () => stageDpr(typeof window !== "undefined" ? window.devicePixelRatio : 1);

export default function SutangSensualLiveStage({ active = true, layout = null, mobile = false, createEngine = createSutangSensualStageEngine }) {
  const supported = createEngine !== createSutangSensualStageEngine || webglAvailable();
  const [phase, setPhase] = useState(() => (prefersReducedMotion() ? "reduced" : supported ? "live" : "fallback"));
  const [ready, setReady] = useState(false);
  const hostRef = useRef(null), engineRef = useRef(null);
  const layoutRef = useRef(layout), mobileRef = useRef(mobile);
  const running = phase === "live" && active;

  useEffect(() => {
    layoutRef.current = layout;
    if (engineRef.current && layout) engineRef.current.setLayout(layout, currentDpr());
  }, [layout]);
  useEffect(() => { mobileRef.current = mobile; }, [mobile]); // 只在建引擎时取一次，转屏不重建

  // 系统「减少动态效果」中途打开 / 关闭：立刻停用或恢复
  useEffect(() => subscribeReducedMotion((reduced) => {
    setReady(false);
    setPhase(reduced ? "reduced" : supported ? "live" : "fallback");
  }), [supported]);

  useEffect(() => {
    if (!running) return undefined;
    let disposed = false;
    const engine = createEngine({
      host: hostRef.current,
      base: BASE,
      mobile: mobileRef.current,
      onReady: () => { if (!disposed) setReady(true); },
      onFail: () => { if (!disposed) { setReady(false); setPhase("fallback"); } },
    });
    if (!engine) {
      const id = setTimeout(() => { if (!disposed) setPhase("fallback"); }, 0);
      return () => { disposed = true; clearTimeout(id); };
    }
    engineRef.current = engine;
    engine.setActive(true);
    engine.setVisible(pageVisible());
    if (layoutRef.current) engine.setLayout(layoutRef.current, currentDpr());

    const onVisibility = () => engine.setVisible(pageVisible());
    const toCanvas = (e) => {
      const host = hostRef.current, L = layoutRef.current;
      if (!host || !L || !isSutangSensualBackgroundTarget(e.target)) return null;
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
      // 菜单联动：悬停首页菜单按钮时，她看向那个按钮
      const btn = e.target && typeof e.target.closest === "function" ? e.target.closest(".start-screen-menu button") : null;
      const host = hostRef.current, L = layoutRef.current;
      if (btn && host && L && engine.lookAt) {
        const b = btn.getBoundingClientRect(), r = host.getBoundingClientRect();
        const q = clientToCanvas(L, r, b.left + b.width / 2, b.top + b.height / 2);
        engine.lookAt(q[0], q[1]);
        return;
      }
      const p = toCanvas(e);
      if (p) engine.pointer("move", p[0], p[1], "mouse");
    };
    const onOut = (e) => { if (e.pointerType === "mouse" && !e.relatedTarget && engine.leave) engine.leave(); }; // 鼠标离开窗口；触屏抬手也会发无目标的 pointerout，由引擎计时回正
    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("pointerdown", onDown, { passive: true });
    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerout", onOut, { passive: true });
    if (typeof engine.load === "function") engine.load();

    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerout", onOut);
      engine.dispose();
      engineRef.current = null;
      setReady(false);
    };
  }, [running, createEngine]);

  const state = phase === "live" ? (active ? (ready ? "live" : "loading") : "idle") : phase;
  return (
    <div
      ref={hostRef}
      className="entry-backdrop start-live-stage start-sutang-sensual-stage"
      data-stage="sutangSensual"
      data-state={state}
      data-active={active ? "true" : "false"}
      data-ready={running && ready ? "true" : "false"}
      aria-hidden="true"
    />
  );
}
