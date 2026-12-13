// 换了据点（地图转换）后，主栏还开着的建筑/摊位面板自动收起：先播一段消失动画，再真正关掉。
//
// 判定「换了据点」认的是面板打开那一刻所在的据点，不认 building.district——
// 有的入口开面板不带 district；「走去茶馆」这类移动+开门同一拍完成的，面板是在新据点开的，
// 记下的就是新据点，不会被误关。
// 地宫共屏（BUILDING_TYPE.DUNGEON）不收：地宫里的推进本身可能牵动据点。
import { useEffect, useRef, useState } from "react";

export const TRAVEL_CLOSE_MS = 280;

function prefersReducedMotion() {
  try {
    return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  } catch {
    return false;
  }
}

export function useCloseBuildingOnTravel({ panelKey, roomName, exempt = false, onClose }) {
  const [closing, setClosing] = useState(false);
  const openedRef = useRef({ key: null, room: null });
  const timerRef = useRef(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);

  useEffect(() => {
    const opened = openedRef.current;
    if (!panelKey) {
      openedRef.current = { key: null, room: null };
      return;
    }
    if (opened.key !== panelKey) {
      // 新开（或换了一间）：记下开门时的据点；换间时把上一间没播完的动画作废
      if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
      setClosing(false);
      openedRef.current = { key: panelKey, room: roomName };
      return;
    }
    if (exempt || !roomName || opened.room === roomName || timerRef.current) return;
    if (prefersReducedMotion()) { onCloseRef.current?.(); return; }
    setClosing(true);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      setClosing(false);
      onCloseRef.current?.();
    }, TRAVEL_CLOSE_MS);
  }, [panelKey, roomName, exempt]);

  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current); }, []);

  return closing;
}
