// 队友装备三槽挂进「详」菜单（人物详情）里：原先在队伍栏每人一颗「装备」按钮、就地展开，栏位挤、对不齐。
// 这里只算「能不能换、为什么不能换」，三槽本身仍是 CompanionGearPanel（纯展示，动作走 handleCompanionEquip，落账可撤销）。
import React from "react";
import { companionEquipmentOf } from "../../../domain/rules/companion/companionEquip.js";
import CompanionGearPanel from "./CompanionGearPanel.jsx";

/** 不能换装的原因：交手中、或人留守在别的据点；能换时为 null */
export function companionGearBlock({ companion, name, room, dueling = false }) {
  if (dueling) return "交手中换不了行头。";
  const at = companion?.stationed;
  if (at && at.district !== room?.name) return `${name}留守在${at.roomName || at.district}，接回来才能换装。`;
  return null;
}

export default function CompanionGearSection({ companionKey, name, companionState, inv = [], room = null, dueling = false, onEquip }) {
  const companion = companionState?.[companionKey];
  if (!companion?.unlocked || !onEquip) return null;
  return (
    <section className="npc-menu-gear" aria-label={`${name}的装备`}>
      <CompanionGearPanel companionKey={companionKey} name={name} inv={inv}
        blocked={companionGearBlock({ companion, name, room, dueling })}
        equipment={companionEquipmentOf(companion.data)} onEquip={onEquip} />
    </section>
  );
}
