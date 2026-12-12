// 七维悬停卡：开局分配页与右栏七维格共用。
// 桌面鼠标悬停、键盘聚焦即开；触屏点一下开、再点或点别处收。
// 卡片挂到最近的 [data-theme] 祖先（创角页是夜色子树），没有就挂 body，
// 以 fixed 定位躲开右栏与创角页的滚动裁切；坐标用 ref 写入，不写内联 style 属性。
import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SPECIAL_HINTS, buffNote } from "../format/specialHints.js";
import "./specialHint.css";

const GAP = 8;
const EDGE = 12;

function placeCard(trigger, card) {
  const r = trigger.getBoundingClientRect();
  const vw = window.innerWidth || document.documentElement.clientWidth;
  const vh = window.innerHeight || document.documentElement.clientHeight;
  const w = card.offsetWidth;
  const h = card.offsetHeight;
  const left = Math.max(EDGE, Math.min(r.left, vw - w - EDGE));
  const below = r.bottom + GAP;
  const top = below + h <= vh - EDGE || r.top - GAP - h < EDGE ? below : r.top - GAP - h;
  card.style.setProperty("left", `${Math.round(left)}px`);
  card.style.setProperty("top", `${Math.round(Math.max(EDGE, top))}px`);
}

export default function SpecialHint({ stat, base, effective, as: Tag = "span", className, children }) {
  const hint = SPECIAL_HINTS[stat];
  const [open, setOpen] = useState(false);
  const [host, setHost] = useState(null);
  const triggerRef = useRef(null);
  const cardRef = useRef(null);
  const pointerRef = useRef("mouse");
  const cardId = useId();
  const note = buffNote(base, effective);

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

  if (!hint) return <Tag className={className}>{children}</Tag>;
  // 列表项先在 return 之前算好：scripts/propsCheck.mjs 按正则找箭头参数，写在 JSX 里会认不出。
  const effectItems = hint.effects.map((effectLine) => <li key={effectLine}>{effectLine}</li>);

  const onPointerDown = (e) => { pointerRef.current = e.pointerType || "mouse"; };
  const onPointerEnter = (e) => { if ((e.pointerType || "mouse") === "mouse") show(); };
  const onPointerLeave = (e) => { if ((e.pointerType || "mouse") === "mouse") hide(); };
  const onClick = () => {
    if (pointerRef.current === "mouse") return;
    if (open) hide(); else show();
  };
  // 触屏点按也会先聚焦：只认键盘聚焦，点按交给 onClick 开合。
  const onFocus = (e) => { if (e.target.matches?.(":focus-visible")) show(); };

  return (
    <>
      <Tag
        ref={triggerRef}
        className={className ? `${className} special-hint-trigger` : "special-hint-trigger"}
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
        <div ref={cardRef} id={cardId} role="tooltip" className="special-hint-card">
          <div className="special-hint-head">
            <span className="special-hint-name">{stat}</span>
            <span className="special-hint-title">{hint.title}</span>
          </div>
          <p className="special-hint-gist">{hint.gist}</p>
          <ul className="special-hint-effects">
            {effectItems}
          </ul>
          {note && <div className="special-hint-buff">{note}</div>}
        </div>,
        host,
      )}
    </>
  );
}
