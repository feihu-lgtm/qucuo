import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { npcDisplayArtUrl } from "../../art/art.js";
import { gameStore } from "../../../store/gameStore.js";

// 点头像放大看立绘：压暗全屏，点任意处或按 Esc 收起。缺图时给一枚大印章，不破图。
export default function PortraitZoom({ target, onClose }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!target) return undefined;
    setFailed(false);
    const onKey = (e) => { if (e.key === "Escape") onClose?.(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [target, onClose]);
  if (!target) return null;
  const url = npcDisplayArtUrl(target.name, target.npc || null, gameStore.getState(), { inCombat: true });
  const node = (
    <div className="dfx-zoom" role="dialog" aria-modal="true" aria-label={`${target.name}的立绘`} onClick={onClose}>
      <div className="dfx-zoom-frame">
        {url && !failed
          ? <img className="dfx-zoom-img" src={url} alt={target.name} onError={() => setFailed(true)} />
          : <span className="dfx-zoom-seal" aria-hidden="true">{String(target.name || "？").slice(0, 1)}</span>}
        <div className="dfx-zoom-name">{target.name}</div>
        <div className="dfx-zoom-hint">点任意处收起</div>
      </div>
    </div>
  );
  return typeof document !== "undefined" ? createPortal(node, document.body) : node;
}
