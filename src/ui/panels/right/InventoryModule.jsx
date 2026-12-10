import { CATALOG_INDEX } from "../../../domain/data/items/catalog.js";
import { recipeNameOfItem } from "../../../domain/data/items/catalogOps.js";
import { setActiveItemMenu } from "../../../store/sessionUiStore.js";
import { QUALITY_COLOR } from "../../../domain/data/items/qualityColor.js";
import ItemIcon from "../../components/ItemIcon.jsx";
import { useGameStore } from "../../../store/gameStore.js";
import { pouchViewFor } from "../../../store/pouchView.js";
import FoodPouch from "./FoodPouch.jsx";
import TierName from "../../components/TierName.jsx";
import { itemTier } from "../../../domain/data/items/tierNames.js";

export default function InventoryModule({ inv }) {
  // COOK-2：食材、调料、曲与奇珍归食材袋陈列（同一个背包，只换陈列）；其余照旧列在包袱里
  const time = useGameStore((s) => s.time);
  const pouch = pouchViewFor(inv, time);
  const restSet = new Set(pouch.restIndices);
  const rows = inv.map((it, i) => {
    if (!restSet.has(i)) return null;
    const isObj = typeof it === "object";
    const name = isObj ? it.name : it;
    const quality = isObj ? (it.quality || "白") : null;
    const color = isObj ? (QUALITY_COLOR[quality] || "var(--warn)") : "var(--text)";
    const canConsume = !!((isObj && it.consumable) || CATALOG_INDEX[name]?.consumable || recipeNameOfItem(it));
    const tag = isObj && it.equipped ? "已披挂"
      : canConsume ? "用"
      : (isObj && ["weapon", "armor", "accessory"].includes(it.category)) ? "穿"
      : "";
    return (
      <div
        key={isObj ? (it.id || i) : i}
        onClick={() => setActiveItemMenu({ item: it, mode: "inventory", canConsume })}
        className="pack-row"
      >
        <button
          type="button"
          className="pack-row-art"
          onClick={(e) => { e.stopPropagation(); setActiveItemMenu({ item: it, mode: "inventory", canConsume, zoom: true }); }}
          title="放大看看"
          aria-label={`放大看看${name}`}
        >
          <ItemIcon item={it} size="xs" />
        </button>
        <span className="pack-row-name" style={{ color }}>
          {name}{isObj && quality !== "白" ? <span className="pack-row-q">（<TierName tier={itemTier(it).tier} glow={it.glow}>{itemTier(it).name}</TierName>）</span> : ""}
        </span>
        {tag && <span className="pack-row-tag">{tag}</span>}
      </div>
    );
  });

  return (
    <>
      <FoodPouch view={pouch} />
      <div className="right-section">
        <div className="panel-sec-label">
          包袱 <span className="panel-sec-sub">{pouch.restIndices.length}件 · 点击看介绍</span>
        </div>
        {rows}
        {pouch.restIndices.length === 0 && <div className="panel-empty-dim">空空如也</div>}
      </div>
    </>
  );
}
