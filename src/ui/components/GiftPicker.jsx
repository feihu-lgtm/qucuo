// 挑一件东西送人：人物页「送礼」、互动菜单「送礼」、书信「附礼」共用。
// 夜色精修：一列细线行，每行一枚实物缩略图（ItemThumb）、品阶色物名与类目；点中一行再按「送出」，
// 不用浏览器原生的输入框。note 给一句说明（如对方不在此地时改为随信寄去）。
import React, { useState } from "react";
import { ModalShell } from "../primitives/index.js";
import { ModalCancel } from "../primitives/ModalShell.jsx";
import ItemThumb from "./ItemThumb.jsx";
import { itemTier } from "../../domain/data/items/tierNames.js";

const CATEGORY_LABEL = { weapon: "兵器", armor: "护甲", accessory: "饰品", misc: "杂物", food: "食物" };

function keyOf(item, i) {
  return typeof item === "object" && item?.id != null ? item.id : `${typeof item === "string" ? item : item?.name}-${i}`;
}

// bare：只渲染面板内容、不套外壳——由已经开着的外壳（如 NpcActionMenu）同壳换页，避免遮罩与面板重放。
export default function GiftPicker({ title, note, inv = [], confirmLabel = "送出", onPick, onClose, bare = false }) {
  const [pickedKey, setPickedKey] = useState(null);
  const rows = inv.map((item, i) => {
    const obj = typeof item === "object" && item ? item : { name: String(item) };
    return { key: keyOf(item, i), item, obj };
  });
  const picked = rows.find((r) => r.key === pickedKey) || null;

  const body = (
    <>
      <div className="gift-picker-head">
        <div className="gift-picker-title">{title}</div>
        {note && <div className="gift-picker-note">{note}</div>}
      </div>
      {rows.length === 0 ? (
        <div className="gift-picker-empty">包袱空空，没什么拿得出手的东西。</div>
      ) : (
        <div className="gift-picker-list" role="listbox" aria-label="包袱里的东西">
          {rows.map(({ key, obj }) => (
            <button
              key={key}
              type="button"
              role="option"
              aria-selected={pickedKey === key}
              className="gift-picker-row"
              onClick={() => setPickedKey(key)}
              onDoubleClick={() => onPick(rows.find((r) => r.key === key).item)}
            >
              <ItemThumb item={obj} size="sm" />
              <span className="gift-picker-main">
                <span className="gift-picker-name q" data-quality={obj.quality || "白"}>{obj.name}</span>
                <span className="gift-picker-meta">
                  {[obj.dishBox ? "食盒" : (CATEGORY_LABEL[obj.category] || "杂物"), obj.dishBox ? obj.dishTier : (obj.quality ? itemTier(obj).name : ""), obj.dishBox ? `${obj.portions}份` : "", obj.equipped ? "已披挂" : ""].filter(Boolean).join("　")}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
      <div className="gift-picker-actions">
        {bare
          ? <button type="button" className="entry-btn" onClick={onClose}>取消</button>
          : <ModalCancel as="button" type="button" className="entry-btn" onClick={onClose}>取消</ModalCancel>}
        <button type="button" className="entry-btn" data-variant="primary" disabled={!picked} onClick={() => picked && onPick(picked.item)}>
          {picked ? `${confirmLabel}「${picked.obj.name}」` : confirmLabel}
        </button>
      </div>
    </>
  );

  if (bare) return body;
  return (
    <ModalShell onClose={onClose} layer="dialog" backdrop="soft" mobile="sheet" showClose={false} ariaLabel={title} panelClassName="gift-picker-panel">
      {body}
    </ModalShell>
  );
}
