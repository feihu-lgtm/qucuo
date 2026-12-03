import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { clearNotice, useNotice } from "../../store/uiStore.js";

const SHOW_MS = 2500;
// 离场兜底：animationend 未触发（节点被移走、动画被外部规则停掉）时，最迟这么久后照常清除。
const LEAVE_FALLBACK_MS = 600;

export default function NoticeToast() {
  const notice = useNotice();
  const id = notice?.id;
  const ref = useRef(null);
  const [leavingId, setLeavingId] = useState(null);
  const leaving = id != null && leavingId === id;

  // 定位、层级、外观与进退场都在 tokens.css 的 .blocked-direction-toast；这里只把随顶栏高度变化的
  // top 写进 --toast-top（在绘制前写入，首帧即到位，不再经 state 重渲染）。
  useLayoutEffect(() => {
    if (!notice) return undefined;
    const bar = document.querySelector(".mobile-top-row");
    const updateTop = () => {
      const top = Math.ceil((bar?.getBoundingClientRect().bottom || 0) + 8);
      ref.current?.style.setProperty("--toast-top", `${top}px`);
    };
    updateTop();
    const observer = bar && typeof ResizeObserver !== "undefined" ? new ResizeObserver(updateTop) : null;
    observer?.observe(bar);
    const viewport = window.visualViewport;
    window.addEventListener("resize", updateTop);
    viewport?.addEventListener("resize", updateTop);
    viewport?.addEventListener("scroll", updateTop);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", updateTop);
      viewport?.removeEventListener("resize", updateTop);
      viewport?.removeEventListener("scroll", updateTop);
    };
  }, [id]);

  // 到时先进入离场，不直接清除。
  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setLeavingId(notice.id), SHOW_MS);
    return () => clearTimeout(timer);
  }, [id]);

  // 离场兜底。新提示到来时 id 变化，本条离场随之作废。
  useEffect(() => {
    if (!leaving) return undefined;
    const timer = setTimeout(() => clearNotice(id), LEAVE_FALLBACK_MS);
    return () => clearTimeout(timer);
  }, [leaving, id]);

  if (!notice || typeof document === "undefined") return null;

  const onAnimationEnd = (event) => {
    if (!leaving || event.target !== event.currentTarget) return;
    if (event.animationName === "blocked-notice-out" || event.animationName === "cont-rm-fade-out") {
      clearNotice(notice.id);
    }
  };

  return createPortal(
    <button
      key={notice.id}
      ref={ref}
      type="button"
      role="status"
      aria-live="polite"
      className="blocked-direction-toast"
      data-leaving={leaving ? "true" : undefined}
      onClick={() => setLeavingId(notice.id)}
      onAnimationEnd={onAnimationEnd}
    >
      {notice.text}
    </button>,
    document.body,
  );
}
