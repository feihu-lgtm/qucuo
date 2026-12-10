// COOK-2 食材袋：包袱上方单开一格，三档陈列——收起（一行摘要）、格子（七区叠格）、放大（筛选与产地典故）。
// 只陈列，不改存档；点一格照旧弹物件菜单（看、送人、丢弃）。零内联样式。
import { useState } from "react";
import { consumableOfItem } from "../../../domain/data/items/catalogOps.js";
import { useGameStore } from "../../../store/gameStore.js";
import { setActiveItemMenu } from "../../../store/sessionUiStore.js";
import { POUCH_ZONES } from "../../../store/pouchView.js";
import ItemIcon from "../../components/ItemIcon.jsx";
import { tierNameOf, tierOfQuality } from "../../../domain/data/items/tierNames.js";

const MODES = ["收起", "格子", "放大"];
const freshLabel = (f) => (f.state === "不坏" ? "" : f.state === "新鲜" ? `鲜 ${f.daysLeft} 天` : f.state);

function PouchModes({ mode, onPick }) {
  const buttons = MODES.map((modeName) => (
    <button key={modeName} type="button" className="food-pouch-mode" aria-pressed={mode === modeName} onClick={() => onPick(modeName)}>
      {modeName}
    </button>
  ));
  return <span className="food-pouch-modes">{buttons}</span>;
}

export default function FoodPouch({ view }) {
  const [mode, setMode] = useState("收起");
  const [zone, setZone] = useState("全部");
  const [starOnly, setStarOnly] = useState(false);
  useGameStore((s) => s.time); // 跨日刷新新鲜度
  if (!view || (!view.used && !view.overflow)) return null;
  const open = (cell, zoom = false) => setActiveItemMenu({ item: cell.item, mode: "inventory", canConsume: !!consumableOfItem(cell.item), ...(zoom ? { zoom: true } : {}) });
  const summary = `食材袋 · ${view.used}/${view.capacity} 份${view.spoilingCount ? ` · ${view.spoilingCount} 样快坏了` : ""}`;

  return (
    <div className="right-section food-pouch" data-mode={mode}>
      <div className="panel-sec-label food-pouch-head">
        <span>{summary}</span>
        <PouchModes mode={mode} onPick={setMode} />
      </div>
      {view.overflow > 0 && <div className="food-pouch-overflow">袋子满了，还有 {view.overflow} 份料留在包袱里。</div>}

      {mode === "格子" && view.zones.map(({ zone: z, cells }) => (
        <div className="food-pouch-zone" key={z}>
          <div className="food-pouch-zone-label">{z}</div>
          <div className="food-pouch-grid">
            {cells.map((cell) => (
              <button
                type="button" key={cell.key} className="food-pouch-cell" data-quality={cell.quality}
                data-spoiling={cell.spoiling || undefined} data-fresh={cell.freshness.state}
                title={`${cell.name}（${tierNameOf("ingredient", tierOfQuality(cell.quality))}）${freshLabel(cell.freshness) ? `·${freshLabel(cell.freshness)}` : ""}`}
                onClick={() => open(cell)}
              >
                <ItemIcon item={cell.item} size="xs" />
                <span className="food-pouch-count">{cell.count}</span>
              </button>
            ))}
          </div>
        </div>
      ))}

      {mode === "放大" && (
        <div className="food-pouch-full">
          <div className="food-pouch-filters">
            {["全部", ...POUCH_ZONES].map((z) => (
              <button key={z} type="button" className="food-pouch-chip" aria-pressed={zone === z} onClick={() => setZone(z)}>{z}</button>
            ))}
            <button type="button" className="food-pouch-chip" aria-pressed={starOnly} onClick={() => setStarOnly((v) => !v)}>★ 奇珍</button>
          </div>
          {view.cells.filter((c) => (zone === "全部" || c.zone === zone) && (!starOnly || c.star)).map((cell) => (
            <div key={cell.key} className="food-pouch-row" data-quality={cell.quality} onClick={() => open(cell)}>
              <button type="button" className="pack-row-art" aria-label={`放大看看${cell.name}`} onClick={(e) => { e.stopPropagation(); open(cell, true); }}>
                <ItemIcon item={cell.item} size="xs" />
              </button>
              <div className="food-pouch-row-body">
                <div className="food-pouch-row-title">
                  <span className="food-pouch-row-name">{cell.name}</span>
                  <span className="food-pouch-row-meta">{cell.zone} · {cell.count} 份{freshLabel(cell.freshness) ? ` · ${freshLabel(cell.freshness)}` : ""}</span>
                </div>
                {cell.item?.desc && <div className="food-pouch-row-desc">{cell.item.desc}</div>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
