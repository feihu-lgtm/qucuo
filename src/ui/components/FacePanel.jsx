import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { chromeBtn } from "../../utils/theme.js";
import FaceContent from "./faces/FaceContent.jsx";
import FaceEditor from "./faces/FaceEditor.jsx";
import useFaceNavigation from "./faces/useFaceNavigation.js";
import { currentMarker, slideMarker } from "../motion/flip.js";
import "./faces/faces.css";

const visible = () => true;
const unblocked = () => false;
// 选定墨线的基准宽度（px），须与 faces.css 中 .face-label-ink 的 width 一致。
const INK_BASE = 100;

function currentLabelBox(labels) {
  const cur = labels?.querySelector(".face-label-current");
  return cur ? { x: cur.offsetLeft, w: cur.offsetWidth } : null;
}

export default function FacePanel({ faces, theme, renderModule, isMobile = false, swipe = true,
  isModuleVisible = visible, isKeyboardBlocked = unblocked, label = "面板", className = "", badges = null,
  splitFace = null }) {
  const [editing, setEditing] = useState(false);
  const [scrollbarWidth, setScrollbarWidth] = useState(0);
  const contentRef = useRef(null);
  const instanceId = useId();
  const { preferences, face, direction, editable, enableKeyboard, rotate, select } = faces;
  const panelId = `${instanceId}-${face.id}`;
  const modules = face.modules.filter(isModuleVisible);
  useFaceNavigation({ isMobile, editing, contentRef, rotate, enableKeyboard, isKeyboardBlocked, swipe });

  // 选定墨线（模式 g）：切面时从旧标签滑到新标签；编排中、首次挂载只静态落位。
  const labelsRef = useRef(null);
  const inkRef = useRef(null);
  const inkIndexRef = useRef(null);
  useLayoutEffect(() => {
    const labels = labelsRef.current;
    const ink = inkRef.current;
    if (!labels || !ink) return;
    const next = currentLabelBox(labels);
    if (!next) {
      labels.removeAttribute("data-ink");
      return;
    }
    const index = preferences.currentIndex;
    const moved = inkIndexRef.current !== null && inkIndexRef.current !== index && !editing;
    const prev = moved ? currentMarker(ink, INK_BASE) : null;
    slideMarker(ink, prev, next, { base: INK_BASE, animate: moved });
    labels.setAttribute("data-ink", "on");
    inkIndexRef.current = index;
  }, [preferences.currentIndex, preferences.faces, editing]);

  // 栏宽或字体变化（含窗口 resize）只静态重算，不做动画。
  useEffect(() => {
    const labels = labelsRef.current;
    const ink = inkRef.current;
    if (!labels || !ink || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(() => {
      const next = currentLabelBox(labels);
      if (next) slideMarker(ink, null, next, { base: INK_BASE, animate: false });
    });
    observer.observe(labels);
    for (const child of labels.children) observer.observe(child);
    return () => observer.disconnect();
  }, [preferences.faces]);
  return (
    <div className={`face-panel ${className}`}>
      <nav className="face-bar" aria-label={`${label}面切换`}>
        <div className="face-labels" role="group" aria-label={`${label}各面`} ref={labelsRef}>
          {preferences.faces.map((item, index) => (
            <FaceLabel key={item.id} item={item} index={index} preferences={preferences}
              instanceId={instanceId} rotate={rotate} select={select} fresh={Boolean(badges?.has?.(item.id))} />
          ))}
          <span className="face-label-ink" ref={inkRef} aria-hidden="true" />
        </div>
        <div className="face-controls">
          {editable && <button type="button" aria-label="编排" title="编排" aria-expanded={editing}
            style={chromeBtn(theme, { active: editing })} onClick={() => setEditing(value => !value)}>⚙</button>}
        </div>
      </nav>
      {editable && editing && <FaceEditor faces={faces} theme={theme} />}
      <div className="face-stage" ref={contentRef} style={{ touchAction: swipe ? "pan-y pinch-zoom" : "auto" }}>
        <FaceContent key={face.id} face={face} panelId={panelId} labelId={`${instanceId}-label-${face.id}`}
          direction={direction} modules={modules} renderModule={renderModule} editable={editable}
          split={splitFace ? splitFace(face, modules) : null}
          onScrollbarChange={setScrollbarWidth} />
        <button type="button" className="face-edge face-edge-previous" aria-label="上一面"
          style={{ color: theme.textDim }} onClick={() => rotate(-1)}>‹</button>
        <button type="button" className="face-edge face-edge-next" aria-label="下一面"
          style={{ color: theme.textDim, right: Math.max(16, scrollbarWidth) }} onClick={() => rotate(1)}>›</button>
      </div>
    </div>
  );
}

// fresh：这一面有新动静（如任务面有新的一段），标签右上角点一粒朱砂，口径同来信未读。
function FaceLabel({ item, index, preferences, instanceId, rotate, select, fresh = false }) {
  const count = preferences.faces.length;
  const offset = (index - preferences.currentIndex + count) % count;
  const position = offset === 0 ? "current" : offset === 1 ? "next"
    : offset === count - 1 ? "previous" : "hidden";
  const side = position === "previous" || position === "next";
  const onPick = () => {
    if (side) { rotate(position === "previous" ? -1 : 1); return; }
    if (typeof select === "function") select(index);
    else rotate(offset);
  };
  return (
    <div id={`${instanceId}-label-${item.id}`} className={`face-label face-label-${position}`} data-fresh={fresh ? "" : undefined}>
      {position === "current"
        ? <span aria-current="true">{item.name || "未命名"}</span>
        : <button type="button" aria-label={side ? `${position === "previous" ? "上一面" : "下一面"}${fresh ? "，有新动静" : ""}` : undefined}
            onClick={onPick}>{item.name || "未命名"}{fresh && !side && <span className="face-label-sr">，有新动静</span>}</button>}
      {fresh && <span className="face-label-dot" aria-hidden="true" />}
    </div>
  );
}
