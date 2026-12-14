// 首页「猫儿姑娘·屋檐打地鼠」的 Canvas 2D 动态层：她趴在天都镇屋脊后，猫耳、鼻子、胸口、舌头、肉垫、尾巴、墨团都能点，
// 尾巴、爪子、墨团、舌头像打地鼠一样轮流冒头；七样都点中过一遍，落一阵鱼干雨。叠在静态底图（start-rig-maoer-roof/maoer-roof-fallback.webp）之上，
// 与底图同一构图、同一焦点锁定布局（cgStageLayout 的 maoerRoof），首帧画好才淡入，零白屏。
// 以下任一情况不画动态层、露出下面的静态底图：系统要求减少动态效果、拿不到 2D 上下文、资源加载出错。
// 与其他舞台的隔离：引擎只在 active（当前画面就是猫儿姑娘）时存在，切走的同一拍就 dispose，切回再新建。
// 互动只听首页背景上的点按与悬停：按钮、链接、开关、菜单、弹窗上的点击一律放行，从不 preventDefault。
import React, { useEffect, useRef, useState } from "react";
import { createMaoerRoofStageEngine } from "./maoerRoofStageEngine.js";
import { clientToCanvas, stageDpr } from "./yuanStageLayout.js";
import { prefersReducedMotion, subscribeReducedMotion } from "../../utils/viewport.js";

const BASE = (typeof import.meta !== "undefined" && import.meta.env && import.meta.env.BASE_URL) || "/";

// 这些元素上的点按归它们自己，舞台不接（与其他舞台同一份名单，各自一份免得分块互相拖带）
const MAOER_ROOF_IGNORE_SELECTOR = [
  "button", "a", "input", "select", "textarea", "label", "summary",
  "[role=\"button\"]", "[role=\"link\"]", "[role=\"switch\"]", "[role=\"group\"]", "[role=\"dialog\"]", "[aria-modal=\"true\"]",
  ".start-screen-menu", ".start-screen-load-panel", ".start-bg-toggle", ".start-screen-footer", ".start-screen-corner-status", ".start-intro",
].join(", ");

/** 点按是否落在首页背景（标题空白、侧栏空白、露出的画面）上 */
function isMaoerRoofBackgroundTarget(target) {
  if (!target || typeof target.closest !== "function") return false;
  if (!target.closest(".start-screen-root")) return false;
  return !target.closest(MAOER_ROOF_IGNORE_SELECTOR);
}

// 只用 Canvas 2D，不需要 WebGL
const canvas2dAvailable = () => typeof document !== "undefined" && typeof window !== "undefined" && typeof window.CanvasRenderingContext2D !== "undefined";
const pageVisible = () => typeof document === "undefined" || document.visibilityState !== "hidden";
const currentDpr = () => stageDpr(typeof window !== "undefined" ? window.devicePixelRatio : 1);

export default function MaoerRoofLiveStage({ active = true, layout = null, mobile = false, createEngine = createMaoerRoofStageEngine }) {
  const supported = createEngine !== createMaoerRoofStageEngine || canvas2dAvailable();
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
      if (!host || !L || !isMaoerRoofBackgroundTarget(e.target)) return null;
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
      className="entry-backdrop start-live-stage start-maoer-roof-stage"
      data-stage="maoerRoof"
      data-state={state}
      data-active={active ? "true" : "false"}
      data-ready={running && ready ? "true" : "false"}
      aria-hidden="true"
    />
  );
}
