import { useEffect, useLayoutEffect, useRef } from "react";
import { Button } from "../primitives/index.js";
import { currentMarker, slideMarker } from "../motion/flip.js";

// 选定胶囊（模式 g）：全栏唯一一枚，换栏时从旧按钮滑到新按钮（前缘先到、略扁、不超调）；
// 按钮文字随面序号变宽、栏宽变化时只静态重算。胶囊就位后 nav 挂 data-pill="on"，
// mobile.css 隐去被选按钮自带的底色与描边；脚本未运行时保留原选中外观作降级。
const PILL_BASE = 100;

function pressedBox(nav) {
  const btn = nav?.querySelector(':scope > button[aria-pressed="true"]');
  return btn ? { x: btn.offsetLeft, w: btn.offsetWidth, y: btn.offsetTop, h: btn.offsetHeight } : null;
}

function placePill(nav, pill, prev, animate) {
  const box = pressedBox(nav);
  if (!box) {
    nav.removeAttribute("data-pill");
    return;
  }
  pill.style.setProperty("--pill-y", `${box.y}px`);
  pill.style.setProperty("--pill-h", `${box.h}px`);
  slideMarker(pill, prev, box, { base: PILL_BASE, animate, xVar: "--pill-x", sVar: "--pill-s" });
  nav.setAttribute("data-pill", "on");
}

export default function MobileTabBar({ theme, column, onSelect, leftFaces, rightFaces }) {
  const navRef = useRef(null);
  const pillRef = useRef(null);
  const columnRef = useRef(null);

  useLayoutEffect(() => {
    const nav = navRef.current;
    const pill = pillRef.current;
    if (!nav || !pill) return;
    const moved = columnRef.current !== null && columnRef.current !== column;
    placePill(nav, pill, moved ? currentMarker(pill, PILL_BASE) : null, moved);
    columnRef.current = column;
  }, [column, leftFaces?.index, leftFaces?.count, rightFaces?.index, rightFaces?.count]);

  useEffect(() => {
    const nav = navRef.current;
    const pill = pillRef.current;
    if (!nav || !pill || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(() => placePill(nav, pill, null, false));
    observer.observe(nav);
    for (const child of nav.children) observer.observe(child);
    return () => observer.disconnect();
  }, []);

  return (
    <nav ref={navRef} className="mobile-tab-bar" aria-label="界面栏目" style={{ borderTop: `1px solid ${theme.border}`, background: theme.bg }}>
      <span ref={pillRef} className="mobile-tab-pill" aria-hidden="true" />
      {[["left", "左", leftFaces], ["center", "中"], ["right", "右", rightFaces]].map(([id, label, faces]) => {
        const text = faces ? `${label} ${faces.index + 1}/${faces.count}` : label;
        const description = faces ? `${text} · ${faces.face.name}` : (id === "center" ? "中 · 叙事" : label);
        return <Button variant="chrome" font="native" active={column === id} key={id} type="button" aria-label={description} title={description}
          aria-current={column === id ? "page" : undefined} onClick={() => onSelect(id)} style={{ minWidth: 44, height: 44, fontFamily: "inherit" }}>{text}</Button>;
      })}
    </nav>
  );
}
