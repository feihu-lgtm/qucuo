// 图鉴 ·「画卷」页：全部美术图。目录来自 ui/art/galleryCatalog.js（只读 domain/data 清单并拼出图片地址），
// 搜索 + 分类筛选 + 1:1 缩略图网格；首屏只渲 60 张，「加载更多」「展开全部」分批放出，避免千张图一次涌出。
// 人物缩略图跟立绘档位走；点任意缩略图打开共享大图灯箱。首页与局内的图鉴是同一个，这一页嵌在里面。
import React, { useMemo, useState } from "react";
import ArtTierToggle, { useGalleryTier } from "../components/ArtTierToggle.jsx";
import {
  GALLERY_CATEGORIES, GALLERY_CATEGORY, GALLERY_ENTRIES, entryUrlForTier, filterGallery, galleryCounts,
} from "../art/galleryCatalog.js";
import ImageLightbox from "./ImageLightbox.jsx";

export const GALLERY_PAGE = 60;

export default function GalleryPane({ entries = GALLERY_ENTRIES, keyword = "" }) {
  const tier = useGalleryTier();
  const [category, setCategory] = useState(GALLERY_CATEGORY.ALL);
  const [limit, setLimit] = useState(GALLERY_PAGE);
  const [openIndex, setOpenIndex] = useState(null);
  const counts = useMemo(() => galleryCounts(entries), [entries]);
  const filtered = useMemo(() => filterGallery(entries, { category, query: keyword }), [entries, category, keyword]);
  const visible = filtered.slice(0, limit);
  const lightboxItems = useMemo(
    () => filtered.map((e) => ({ ...e, url: entryUrlForTier(e, tier), source: e.category })),
    [filtered, tier],
  );
  const pickCategory = (next) => { setCategory(next); setLimit(GALLERY_PAGE); };
  const categoryChips = GALLERY_CATEGORIES.map((cat) => (
    <button key={cat} type="button" className="codex-chip" data-on={category === cat} aria-pressed={category === cat} onClick={() => pickCategory(cat)}>
      {cat}<span className="gallery-tab-count">{counts[cat]}</span>
    </button>
  ));

  return (
    <div className="mobile-codex-content gallery-pane">
      <div className="gallery-pane-head">
        <span className="gallery-pane-title">全图图鉴</span>
        <span className="gallery-total">共 {counts[GALLERY_CATEGORY.ALL]} 张　显示 {visible.length} / {filtered.length}</span>
      </div>
      <div className="gallery-tabs" role="group" aria-label="画卷分类">
        {categoryChips}
      </div>

      {filtered.length === 0 && <div className="codex-empty">没有找到相符的图。</div>}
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
    </div>
  );
}
