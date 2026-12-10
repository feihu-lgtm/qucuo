import { ITEM_CATEGORY, CATEGORY_LABEL, toggleEquip } from "../../../domain/rules/economy/equipment.js";
import { effectBrief } from "../../../domain/rules/economy/itemEffectText.js";
import { QUALITY_COLOR } from "../../../domain/data/items/qualityColor.js";
import { statLabel } from "../../format/itemStats.js";
import { Icon } from "../../primitives/index.js";
import ItemIcon from "../../components/ItemIcon.jsx";
import { setActiveItemMenu } from "../../../store/sessionUiStore.js";
import TierName from "../../components/TierName.jsx";
import { itemTier } from "../../../domain/data/items/tierNames.js";

// 点图标：打开物品菜单并放大实物图（可查看、卸下）；点图标以外的地方仍是一键穿脱。
const openItem = (item) => (e) => {
  e.stopPropagation();
  setActiveItemMenu({ item, mode: "inventory", canConsume: false, zoom: true });
};

const SLOT_ICON = {
  [ITEM_CATEGORY.WEAPON]: "招式",
  [ITEM_CATEGORY.ARMOR]: "防御",
  [ITEM_CATEGORY.ACCESSORY]: "饰品",
};

// dungeonLock（副本三栏外壳传入的只读锁）：交手中穿脱一概锁住，看图照常。
export default function EquipmentModule({ inv, setInv, dungeonLock = null }) {
  const locked = Boolean(dungeonLock?.inCombat);
  const toggle = (id) => { if (!locked) setInv(v => toggleEquip(v, id)); };
  return (
    <div className="right-section">
      <div className="panel-sec-label">
        装备 <span className="panel-sec-sub">点物品切换装备/卸下</span>
      </div>
      <div className="equip-slot-list">
        {[ITEM_CATEGORY.WEAPON, ITEM_CATEGORY.ARMOR, ITEM_CATEGORY.ACCESSORY].map(cat => {
          const itemsInCat = inv.filter(i => typeof i === "object" && i.category === cat);
          const equipped = itemsInCat.filter(i => i.equipped);
          const spare = itemsInCat.filter(i => !i.equipped);
          const iconName = SLOT_ICON[cat];
          return (
            <div key={cat} className="equip-cat-group">
              {equipped.length === 0 ? (
                <div className="equip-slot equip-slot--empty">
                  <span className="equip-slot-ib"><Icon name={iconName} size={17} /></span>
                  <span className="equip-slot-empty-text">{CATEGORY_LABEL[cat]}　空着</span>
                </div>
              ) : equipped.map(item => {
                const stat = statLabel(item);
                const eff = effectBrief(item.effect, item.sixDim);
                const qc = QUALITY_COLOR[item.quality] || "var(--text)";
                return (
                  <div key={item.id} className="equip-slot" data-locked={locked || undefined} onClick={() => toggle(item.id)}>
                    <button type="button" className="equip-slot-ib is-clickable" onClick={openItem(item)} title="放大看看" aria-label={`放大看看${item.name}`}>
                      <ItemIcon item={item} size="md" fallbackIcon={iconName} />
                    </button>
                    <div className="equip-slot-body">
                      <div className="equip-slot-name">{item.name}</div>
                      <div className="equip-slot-meta">
                        <span>{CATEGORY_LABEL[cat]}</span>
                        <TierName tier={itemTier(item).tier} glow={item.glow}>{itemTier(item).name}</TierName>
                        {stat && <span>{stat}</span>}
                      </div>
                      {eff && <div className="equip-slot-eff">{eff}</div>}
                    </div>
                  </div>
                );
              })}
              {spare.map(item => {
                const stat = statLabel(item);
                const eff = effectBrief(item.effect, item.sixDim);
                return (
                  <div key={item.id} className="equip-spare-row" data-locked={locked || undefined} onClick={() => toggle(item.id)}>
                    <div className="equip-spare-title">
                      <span>
                        <button type="button" className="equip-spare-art" onClick={openItem(item)} title="放大看看" aria-label={`放大看看${item.name}`}>
                          <ItemIcon item={item} size="xs" fallbackIcon={iconName} />
                        </button>
                        {item.name}
                      </span>
                      <span className="equip-spare-meta">({itemTier(item).name}{stat ? `·${stat}` : ""})</span>
                    </div>
                    {eff && <div className="equip-spare-eff">{eff}</div>}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
