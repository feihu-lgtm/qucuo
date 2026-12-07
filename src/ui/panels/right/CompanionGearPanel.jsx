// 队友装备三槽（兵器/护甲/饰品）自由拆装面板：挂在右栏队伍卡片下，展开后逐槽显示当前装备（小图标、名称、主属性），
// 点「装配/更换」展开主角包袱里该槽可用的件，一键装上；已装槽有「卸下」，另有「全部卸下」。
// 纯展示：三槽数据与按钮动作都由 TeamModule 传入（动作走 handleCompanionEquip，落账可撤销）；零内联样式、零 emoji。
import React, { useState } from "react";
import { itemArtUrl } from "../../art/art.js";
import "./companionGear.css";

export const GEAR_SLOTS = Object.freeze([
  { slot: "weapon", label: "兵器" },
  { slot: "armor", label: "护甲" },
  { slot: "accessory", label: "饰品" },
]);

// 主属性一句话：兵器看攻、护甲看防、饰品看六维加成
export function gearStatText(item) {
  if (!item) return "";
  if (item.category === "weapon" && item.atk) return `攻 +${item.atk}`;
  if (item.category === "armor" && item.def) return `防 +${item.def}`;
  const six = Object.entries(item.sixDim || {}).filter(([, v]) => Number(v)).map(([k, v]) => `${k}${v > 0 ? "+" : ""}${v}`);
  return six.join(" ");
}

// 主角包袱里某槽可交给队友的件：对象、带 id、同类、主角自己没穿着
export function bagCandidates(inv, slot) {
  return (Array.isArray(inv) ? inv : []).filter((i) => i && typeof i === "object" && i.id && i.category === slot && !i.equipped);
}

function GearIcon({ item }) {
  const src = itemArtUrl(item);
  return src ? <img className="cg-icon" src={src} alt="" loading="lazy" /> : <span className="cg-icon cg-icon-empty" aria-hidden="true" />;
}

export default function CompanionGearPanel({ companionKey, name, equipment = {}, inv = [], blocked = null, onEquip }) {
  const [picking, setPicking] = useState(null);
  const act = (payload) => { setPicking(null); onEquip?.({ key: companionKey, ...payload }); };
  const anyOn = GEAR_SLOTS.some(({ slot }) => equipment[slot]);
  return (
    <div className="cg-panel" data-part="companion-gear">
      {blocked && <div className="cg-note">{blocked}</div>}
      {GEAR_SLOTS.map(({ slot, label }) => {
        const item = equipment[slot] || null;
        const options = bagCandidates(inv, slot);
        return (
          <div key={slot} className="cg-slot" data-slot={slot}>
            <div className="cg-slot-row">
              <span className="cg-slot-label">{label}</span>
              <GearIcon item={item} />
              {item ? (
                <span className="cg-item" data-quality={item.quality || "白"}>{item.name}<span className="cg-stat">{gearStatText(item)}</span></span>
              ) : <span className="cg-item cg-empty">空</span>}
              <span className="cg-actions">
                <button type="button" className="cg-btn" disabled={Boolean(blocked)} onClick={() => setPicking(picking === slot ? null : slot)}>{item ? "更换" : "装配"}</button>
                {item && <button type="button" className="cg-btn" disabled={Boolean(blocked)} onClick={() => act({ action: "unequip", slot })}>卸下</button>}
              </span>
            </div>
            {picking === slot && !blocked && (
              <div className="cg-pick" role="list" aria-label={`给${name}换${label}`}>
                {options.length === 0 && <div className="cg-note">包袱里没有可用的{label}。</div>}
                {options.map((o) => (
                  <button key={o.id} type="button" role="listitem" className="cg-pick-item" onClick={() => act({ action: "equip", itemId: o.id })}>
                    <GearIcon item={{ ...o }} />
                    <span className="cg-item" data-quality={o.quality || "白"}>{o.name}<span className="cg-stat">{gearStatText(o)}</span></span>
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      })}
      {anyOn && (
        <div className="cg-foot">
          <button type="button" className="cg-btn" disabled={Boolean(blocked)} onClick={() => act({ action: "unequipAll" })}>全部卸下</button>
        </div>
      )}
    </div>
  );
}
