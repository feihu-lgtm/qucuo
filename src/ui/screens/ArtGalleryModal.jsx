// 开局「图鉴」：全图图鉴弹窗。目录来自 ui/art/galleryCatalog.js（只读 domain/data 清单），
// 搜索 + 分类筛选 + 1:1 缩略图网格；首屏只渲 60 张，「加载更多」「展开全部」分批放出，避免千张图一次涌出。
// 人物缩略图跟 ArtTierToggle 的档位走；点任意缩略图打开共享大图灯箱。
import React, { useMemo, useState } from "react";
import ModalShell from "../primitives/ModalShell.jsx";
import ArtTierToggle, { useGalleryTier } from "../components/ArtTierToggle.jsx";
import {
  GALLERY_CATEGORIES, GALLERY_CATEGORY, GALLERY_ENTRIES, entryUrlForTier, filterGallery, galleryCounts,
} from "../art/galleryCatalog.js";
import ImageLightbox from "./ImageLightbox.jsx";

export const GALLERY_PAGE = 60;

export default function ArtGalleryModal({ onClose, entries = GALLERY_ENTRIES }) {
  const tier = useGalleryTier();
  const [category, setCategory] = useState(GALLERY_CATEGORY.ALL);
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(GALLERY_PAGE);
  const [openIndex, setOpenIndex] = useState(null);
  const counts = useMemo(() => galleryCounts(entries), [entries]);
  const filtered = useMemo(() => filterGallery(entries, { category, query }), [entries, category, query]);
  const visible = filtered.slice(0, limit);
  const lightboxItems = useMemo(
    () => filtered.map((e) => ({ ...e, url: entryUrlForTier(e, tier), source: e.category })),
    [filtered, tier],
  );

  const pickCategory = (next) => { setCategory(next); setLimit(GALLERY_PAGE); };
  const changeQuery = (event) => { setQuery(event.target.value); setLimit(GALLERY_PAGE); };

  return (
    <ModalShell
      layer="screen-high"
      onClose={onClose}
      title="全图图鉴"
      className="gallery-modal"
      panelClassName="gallery-panel"
      headerExtra={(
        <span className="gallery-head-extra">
          <span className="gallery-total">共 {counts[GALLERY_CATEGORY.ALL]} 张</span>
          <ArtTierToggle />
        </span>
      )}
    >
      <div className="gallery-toolbar">
        <input
          type="search"
          className="gallery-search"
          placeholder="搜索名字、地点、物件"
          aria-label="搜索图鉴"
          value={query}
          onChange={changeQuery}
        />
        <div className="gallery-tabs" role="group" aria-label="图鉴分类">
          {GALLERY_CATEGORIES.map((c) => (
            <button key={c} type="button" className="entry-chip" aria-pressed={category === c} onClick={() => pickCategory(c)}>
              {c}<span className="gallery-tab-count">{counts[c]}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="gallery-status">显示 {visible.length} / {filtered.length}</div>
      {filtered.length === 0 && <div className="gallery-empty">没有找到相符的图。</div>}
      <ul className="gallery-grid">
        {visible.map((entry, i) => (
          <li key={entry.id} className="gallery-cell">
            <button type="button" className="gallery-thumb" onClick={() => setOpenIndex(i)} title={entry.title}>
              <img src={entryUrlForTier(entry, tier)} alt={entry.title} loading="lazy" decoding="async" />
              <span className="gallery-thumb-name">{entry.title}</span>
            </button>
          </li>
        ))}
      </ul>
      {visible.length < filtered.length && (
        <div className="gallery-more">
          <button type="button" className="entry-btn" onClick={() => setLimit((n) => n + GALLERY_PAGE)}>加载更多</button>
          <button type="button" className="entry-btn" data-variant="text" onClick={() => setLimit(filtered.length)}>展开全部</button>
        </div>
      )}

      {openIndex != null && (
        <ImageLightbox
          items={lightboxItems}
          index={openIndex}
          onIndexChange={setOpenIndex}
          onClose={() => setOpenIndex(null)}
          headerExtra={<ArtTierToggle />}
        />
      )}
    </ModalShell>
  );
}
