// 共享大图灯箱：图鉴与选人共用。object-fit: contain 显示整张图，带标题/副标题/出处、
// 档位或变体切换、上一张/下一张（键盘 ← → 亦可，Esc 由 ModalShell 关闭）、序号指示，
// 以及可选动作按钮（选人时为「选定此人」）。样式全在 screens.css 的 .image-lightbox-* 段。
import React, { useEffect, useState } from "react";
import ModalShell from "../primitives/ModalShell.jsx";
import { sceneLight } from "./cg/sceneLight.js";

// items: [{ id, url, title, subtitle?, source?, variants?: [{ key, label, url }] }]
export default function ImageLightbox({ items, index, onIndexChange, onClose, headerExtra = null, actionLabel = null, onAction = null }) {
  const count = items.length;
  const item = items[index] || null;
  const [variantKey, setVariantKey] = useState(null);
  useEffect(() => { setVariantKey(null); }, [index]);

  const go = (delta) => {
    if (count < 2) return;
    onIndexChange((index + delta + count) % count);
  };

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "ArrowLeft") { event.preventDefault(); go(-1); }
      if (event.key === "ArrowRight") { event.preventDefault(); go(1); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!item) return null;
  const variants = item.variants || [];
  const shown = variants.find((v) => v.key === variantKey) || null;
  const url = shown ? shown.url : item.url;

  return (
    <ModalShell
      layer="top"
      onClose={onClose}
      title={item.title}
      headerExtra={headerExtra}
      className="image-lightbox"
      panelClassName="image-lightbox-panel"
      ariaLabel={`大图：${item.title}`}
    >
      <div className="image-lightbox-body">
        <button type="button" className="image-lightbox-nav" data-dir="prev" aria-label="上一张" onClick={() => go(-1)} disabled={count < 2}>‹</button>
        <figure className="image-lightbox-figure">
          {/\/(?:[^/]*card-cg_[\w-]+|intro-[12]|start-bg)\.webp$/.test(url) ? (
            <span className="cg-light" key={url}>
              <img className="image-lightbox-img" src={url} alt={item.title} decoding="async" onLoad={sceneLight} />
            </span>
          ) : <img className="image-lightbox-img" src={url} alt={item.title} decoding="async" />}
          <figcaption className="image-lightbox-caption">
            {item.subtitle && <span className="image-lightbox-sub">{item.subtitle}</span>}
            {item.source && <span className="image-lightbox-source">{item.source}</span>}
            <span className="image-lightbox-count">{index + 1} / {count}</span>
          </figcaption>
        </figure>
        <button type="button" className="image-lightbox-nav" data-dir="next" aria-label="下一张" onClick={() => go(1)} disabled={count < 2}>›</button>
      </div>
      {(variants.length > 1 || actionLabel) && (
        <div className="image-lightbox-actions">
          {variants.length > 1 && (
            <div className="image-lightbox-variants" role="group" aria-label="档位与变体">
              {variants.map((v) => (
                <button
                  key={v.key}
                  type="button"
                  className="entry-chip"
                  aria-pressed={(shown ? shown.key : variants[0].key) === v.key}
                  onClick={() => setVariantKey(v.key)}
                >
                  {v.label}
                </button>
              ))}
            </div>
          )}
          {actionLabel && onAction && (
            <button type="button" className="entry-btn" data-variant="primary" onClick={() => onAction(item, index)}>
              {actionLabel}
            </button>
          )}
        </div>
      )}
    </ModalShell>
  );
}
