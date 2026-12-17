// 背包：分栏陈列（武器装备、食品、食材、药品、任务道具、杂物），同一个背包只换陈列。
// 食品栏里的「食盒」就是菜库：灶上出锅的菜直接列在这里，点开可吃、可送人。
import { useState } from "react";
import { CATALOG_INDEX } from "../../../domain/data/items/catalog.js";
import { recipeNameOfItem } from "../../../domain/data/items/catalogOps.js";
import { setActiveItemMenu } from "../../../store/sessionUiStore.js";
import { QUALITY_COLOR } from "../../../domain/data/items/qualityColor.js";
import ItemIcon from "../../components/ItemIcon.jsx";
import { useGameStore } from "../../../store/gameStore.js";
import { BAG_TABS, bagView, isPackedDishItem } from "../../../store/bagView.js";
import FoodPouch from "./FoodPouch.jsx";
import TierName from "../../components/TierName.jsx";
import { itemTier } from "../../../domain/data/items/tierNames.js";
import { Tabs } from "../../primitives/index.js";

const SECTION_LABEL = { gear: "武器装备", food: "食品", med: "药品", quest: "任务道具", misc: "杂物" };

function ItemRow({ it, rowKey }) {
  const isObj = typeof it === "object";
  const name = isObj ? it.name : it;
  const quality = isObj ? (it.quality || "白") : null;
  const color = isObj ? (QUALITY_COLOR[quality] || "var(--warn)") : "var(--text)";
  const dishLike = isObj && (it.dishBox || isPackedDishItem(it));
  const canConsume = !!(dishLike || (isObj && it.consumable) || CATALOG_INDEX[name]?.consumable || recipeNameOfItem(it));
  // 右侧角标：已披挂（金框）、食盒份数、可用、可穿；什么都不是就不标
  const [tag, tagKind] = isObj && it.equipped ? ["已披挂", "on"]
    : isObj && it.dishBox ? [`${it.portions}份`, "count"]
    : canConsume ? ["可用", "hint"]
    : (isObj && ["weapon", "armor", "accessory"].includes(it.category)) ? ["可穿", "hint"]
    : ["", ""];
  const tierLabel = isObj && it.dishBox ? it.dishTier : (isObj && quality !== "白" ? itemTier(it).name : "");
  return (
    <div key={rowKey} onClick={() => setActiveItemMenu({ item: it, mode: "inventory", canConsume })} className="pack-row">
      <button
        type="button"
        className="pack-row-art"
        onClick={(e) => { e.stopPropagation(); setActiveItemMenu({ item: it, mode: "inventory", canConsume, zoom: true }); }}
        title="放大看看"
        aria-label={`放大看看${name}`}
      >
        <ItemIcon item={it} size="xs" />
      </button>
      <span className="pack-row-main">
        <span className="pack-row-name" style={{ color }}>{name}</span>
        {tierLabel && <span className="pack-row-q"><TierName tier={itemTier(it).tier} glow={it.glow}>{tierLabel}</TierName></span>}
      </span>
      {tag && <span className="pack-row-tag" data-kind={tagKind}>{tag}</span>}
    </div>
  );
}

const dishRow = (dish) => <ItemRow key={dish.id} rowKey={dish.id} it={dish} />;

// 分区：标题左、件数右，说明另起一行压暗
function Section({ label, count, sub, children, empty }) {
  return (
    <div className="right-section pack-sec">
      <div className="panel-sec-label pack-sec-head">
        <span>{label}</span>
        {count ? <span className="pack-sec-count">{count}</span> : null}
      </div>
      {sub ? <div className="pack-sec-hint">{sub}</div> : null}
      {children}
      {empty && <div className="panel-empty-dim">空空如也</div>}
    </div>
  );
}

export default function InventoryModule({ inv }) {
  const time = useGameStore((s) => s.time);
  const varTree = useGameStore((s) => s.varTree);
  const [tab, setTab] = useState("all");
  const view = bagView(inv, time, varTree);
  const show = (key) => tab === "all" || tab === key;
  const rowsOf = (indices) => indices.map((i) => <ItemRow key={typeof inv[i] === "object" ? (inv[i].id || i) : i} rowKey={i} it={inv[i]} />);
  // 分栏是一排可换行的小签：名字与件数之间留空，空栏压暗（仍可点），见 panels.css「背包分栏」。
  const tabs = BAG_TABS.map((t) => {
    const n = view.counts[t.key] || 0;
    return {
      key: t.key,
      label: (
        <span className="pack-tab-label" data-empty={n ? undefined : ""}>
          {t.label}{n ? <span className="pack-tab-count">{n}</span> : null}
        </span>
      ),
    };
  });

  return (
    <>
      <Tabs items={tabs} value={tab} onChange={setTab} ariaLabel="背包分栏" className="pack-tabs" />
      {show("gear") && (view.sections.gear.length > 0 || tab === "gear") && (
        <Section label={SECTION_LABEL.gear} count={view.sections.gear.length} empty={!view.sections.gear.length}>{rowsOf(view.sections.gear)}</Section>
      )}
      {show("food") && (view.counts.food > 0 || tab === "food") && (
        <Section label={SECTION_LABEL.food} count={view.counts.food} sub={view.dishes.length ? `其中食盒 ${view.dishes.length} 样，点开可吃、可送人` : ""} empty={!view.counts.food}>
          {view.dishes.map(dishRow)}
          {rowsOf(view.sections.food)}
        </Section>
      )}
      {show("pouch") && (tab === "pouch" && !view.pouch.used && !view.pouch.overflow
        ? <Section label="食材" empty />
        : <FoodPouch view={view.pouch} />)}
      {show("med") && (view.sections.med.length > 0 || tab === "med") && (
        <Section label={SECTION_LABEL.med} count={view.sections.med.length} empty={!view.sections.med.length}>{rowsOf(view.sections.med)}</Section>
      )}
      {show("quest") && (view.sections.quest.length > 0 || tab === "quest") && (
        <Section label={SECTION_LABEL.quest} count={view.sections.quest.length} empty={!view.sections.quest.length}>{rowsOf(view.sections.quest)}</Section>
      )}
      {show("misc") && (view.sections.misc.length > 0 || tab === "misc") && (
        <Section label={SECTION_LABEL.misc} count={view.sections.misc.length} empty={!view.sections.misc.length}>{rowsOf(view.sections.misc)}</Section>
      )}
      {tab === "all" && view.counts.all === 0 && <Section label="包袱" empty />}
    </>
  );
}
