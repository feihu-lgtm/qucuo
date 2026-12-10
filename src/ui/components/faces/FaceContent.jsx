import { useLayoutEffect, useRef } from "react";
import { distributedGap } from "./facePreferences.js";

// split：{ top: [模块 id], bottom: [模块 id] } 时整面上下分半，各自固定高度、各自滚动；
// 下半区模块拿到 renderModule(id, { slot: "bottom" })，可按窄条版式渲染。
export default function FaceContent(props) {
  return props.split ? <SplitFaceContent {...props} /> : <StackedFaceContent {...props} />;
}

function StackedFaceContent({ face, panelId, labelId, direction, modules, renderModule, editable, onScrollbarChange }) {
  const scrollRef = useRef(null);
  const listRef = useRef(null);
  useLayoutEffect(() => {
    const scroll = scrollRef.current;
    const list = listRef.current;
    const measure = () => {
      const heights = [...list.children].map(child => child.offsetHeight);
      const gap = distributedGap(scroll.clientHeight - 20, heights);
      list.style.rowGap = `${gap}px`;
      onScrollbarChange(scroll.offsetWidth - scroll.clientWidth);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(scroll);
    for (const child of list.children) observer.observe(child);
    measure();
    return () => observer.disconnect();
  }, [modules, onScrollbarChange]);
  return (
    <div ref={scrollRef} id={panelId} role="region" aria-label={face.name || "未命名"} aria-labelledby={labelId}
      className={`face-content ${direction < 0 ? "face-backward" : "face-forward"}`}>
      <div className="face-modules" ref={listRef}>
        {modules.map(id => <section key={id} data-module={id}>{renderModule(id)}</section>)}
        {!modules.length && <p className="face-empty">本面暂无可显示的模块。{editable && "可点「编排」添加。"}</p>}
      </div>
    </div>
  );
}

function SplitFaceContent({ face, panelId, labelId, direction, split, renderModule, onScrollbarChange }) {
  const topRef = useRef(null);
  useLayoutEffect(() => {
    const top = topRef.current;
    const measure = () => onScrollbarChange(top.offsetWidth - top.clientWidth);
    const observer = new ResizeObserver(measure);
    observer.observe(top);
    measure();
    return () => observer.disconnect();
  }, [split, onScrollbarChange]);
  return (
    <div id={panelId} role="region" aria-label={face.name || "未命名"} aria-labelledby={labelId}
      className={`face-content face-split ${direction < 0 ? "face-backward" : "face-forward"}`}>
      <div className="face-split-top" ref={topRef}>
        <div className="face-modules">
          {split.top.map(id => <section key={id} data-module={id}>{renderModule(id, { slot: "top" })}</section>)}
        </div>
      </div>
      <div className="face-split-bottom">
        {split.bottom.map(id => <section key={id} data-module={id}>{renderModule(id, { slot: "bottom" })}</section>)}
      </div>
    </div>
  );
}
