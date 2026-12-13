// 通用悬停浮卡：七维说明卡、标题卡共用。
// 桌面鼠标悬停、键盘聚焦即开；触屏点一下开、再点或点别处收；Esc、滚动、改窗口大小都收。
// 卡片挂到最近的 [data-theme] 祖先（创角页、开屏是夜色子树），没有就挂 body，
// 以 fixed 定位躲开右栏与创角页的滚动裁切；坐标用 ref 写入，不写内联 style 属性。
import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./hoverCard.css";

const GAP = 8;
const EDGE = 12;
const MIN_ALIGNED_W = 220;

// 触发区在带 data-hover-align 的栏里时，卡片左缘对齐该栏左缘；右侧放不下就收窄卡片，
// 不再整张往左平移（右栏七维卡、十七功卡左缘与栏对齐）。栏太窄（不足 MIN_ALIGNED_W）才退回平移。
function placeCard(trigger, card) {
  const r = trigger.getBoundingClientRect();
  const vw = window.innerWidth || document.documentElement.clientWidth;
  const vh = window.innerHeight || document.documentElement.clientHeight;
  const column = trigger.closest("[data-hover-align]");
  const colLeft = column ? column.getBoundingClientRect().left : null;
  const room = colLeft == null ? 0 : vw - colLeft - EDGE;
  const aligned = colLeft != null && room >= MIN_ALIGNED_W;
  card.style.setProperty("max-width", aligned ? `${Math.floor(room)}px` : "none");
  const w = card.offsetWidth;
  const h = card.offsetHeight;
  const left = aligned ? colLeft : Math.max(EDGE, Math.min(r.left, vw - w - EDGE));
  const below = r.bottom + GAP;
  const top = below + h <= vh - EDGE || r.top - GAP - h < EDGE ? below : r.top - GAP - h;
  card.style.setProperty("left", `${Math.round(left)}px`);
  card.style.setProperty("top", `${Math.round(Math.max(EDGE, top))}px`);
}

/**
 * @param as         触发区元素标签，默认 span
 * @param className  触发区附加类名（自动带 hover-card-trigger）
 * @param cardClassName 卡片附加类名（自动带 hover-card）
 * @param card       卡片内容（React 节点）；为空则只渲染触发区，不挂任何交互
 */
export default function HoverCard({ as: Tag = "span", className, cardClassName, card, children }) {
  const [open, setOpen] = useState(false);
  const [host, setHost] = useState(null);
  const triggerRef = useRef(null);
  const cardRef = useRef(null);
  const pointerRef = useRef("mouse");
  const cardId = useId();

  const show = useCallback(() => {
    const t = triggerRef.current;
    if (!t) return;
    setHost(t.closest("[data-theme]") || document.body);
    setOpen(true);
  }, []);
  const hide = useCallback(() => setOpen(false), []);

  useLayoutEffect(() => {
    if (open && host && triggerRef.current && cardRef.current) placeCard(triggerRef.current, cardRef.current);
  }, [open, host]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    const onOutside = (e) => {
      if (triggerRef.current?.contains(e.target) || cardRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    const onScroll = () => setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onOutside);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onScroll);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onOutside);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onScroll);
    };
  }, [open]);

  if (!card) return <Tag className={className}>{children}</Tag>;

  const onPointerDown = (e) => { pointerRef.current = e.pointerType || "mouse"; };
  const onPointerEnter = (e) => { if ((e.pointerType || "mouse") === "mouse") show(); };
  const onPointerLeave = (e) => { if ((e.pointerType || "mouse") === "mouse") hide(); };
  const onClick = () => {
    if (pointerRef.current === "mouse") return;
    if (open) hide(); else show();
  };
  // 触屏点按也会先聚焦：只认键盘聚焦，点按交给 onClick 开合。
  const onFocus = (e) => { if (e.target.matches?.(":focus-visible")) show(); };
  const triggerClass = className ? `${className} hover-card-trigger` : "hover-card-trigger";
  const cardClass = cardClassName ? `hover-card ${cardClassName}` : "hover-card";

  return (
    <>
      <Tag
        ref={triggerRef}
        className={triggerClass}
        tabIndex={0}
        aria-describedby={open ? cardId : undefined}
        data-open={open ? "" : undefined}
        onPointerDown={onPointerDown}
        onPointerEnter={onPointerEnter}
        onPointerLeave={onPointerLeave}
        onClick={onClick}
        onFocus={onFocus}
        onBlur={hide}
      >
        {children}
      </Tag>
      {open && host && createPortal(
        <div ref={cardRef} id={cardId} role="tooltip" className={cardClass}>{card}</div>,
        host,
      )}
    </>
  );
}
