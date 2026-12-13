// 物件来历（provenance）：东西是怎么到玩家手里的。
// 赴约买下的件早有 { source:"rendezvous", from, place, timeLabel, price, lore }（rendezvousAgenda）；
// 这里补两种：切磋赢来的（source:"duel"）与开元朵朵金蛋所得（source:"goldenEgg"）。
// 送礼时把来历连同物件描述一起喂给说书人——不喂的话，同名的「金蛋」会被收礼人
// 认成自己金鸟下的那颗，伪造地契会被写成别的纸别的印（存档实证，2026-12-13）。

export function duelLootProvenance(npc, state = {}) {
  const district = state.room?.name || "";
  const inner = state.innerRoomName || "";
  return {
    source: "duel",
    from: npc?.name || "",
    place: inner && district ? `${district}·${inner}` : district,
  };
}

export function goldenEggProvenance(ownerName) {
  return { source: "goldenEgg", from: ownerName };
}

// 东西原是收礼人自己的、因切磋落到玩家手里，如今又送回去——物归原主。
export function isReturnToOwner(provenance, recipientName) {
  return !!(provenance?.source === "duel" && provenance.from && provenance.from === recipientName);
}

function howObtained(prov) {
  if (prov.source === "duel") return `${prov.place ? `在${prov.place}` : ""}与${prov.from}切磋，赢了之后从${prov.from}身上得来`;
  if (prov.source === "goldenEgg") return `开${prov.from}金鸟下的金蛋开出来的`;
  if (prov.source === "rendezvous") return `赴${prov.from}之约，${prov.place ? `在${prov.place}` : ""}花${prov.price}两从${prov.from}手里买下`;
  return "";
}

// 送礼提示词的【礼物底细】块：物件是什么（描述）+ 玩家怎么得来的（来历）。
// 来历是给说书人把握分寸的真相，不是收礼人的知识——收礼人亲眼见过或玩家说起才知道；
// 唯有物归原主时收礼人认得出自己的东西。
export function giftFactsNote({ itemName, desc = "", provenance = null } = {}, recipientName = "") {
  if (!itemName) return "";
  const lines = [];
  const plainDesc = String(desc || "").trim().replace(/[。.！!]+$/, "");
  if (plainDesc) lines.push(`「${itemName}」是这样一件东西：${plainDesc}。写到它的形制、材质、成色只照这段描述，不另编。`);
  const how = provenance ? howObtained(provenance) : "";
  if (how) {
    if (isReturnToOwner(provenance, recipientName)) {
      lines.push(`这件东西原是${recipientName}自己的：玩家${how}。此刻玩家把它送还，是物归原主——${recipientName}一眼认得是自己的旧物，按其性情写出失而复得的感激，不得认成别的来路。`);
    } else if (provenance.from === recipientName) {
      lines.push(`这件东西是玩家${how}的，${recipientName}认得出它的来路。`);
    } else {
      lines.push(`玩家手里这件东西是${how}的。这是来历真相，供你把握分寸：${recipientName}只有亲眼见过或玩家说起才知道来路，不知道时不要替对方认定来路，更不得把它认成对方自己给过玩家的东西。`);
    }
  }
  return lines.length ? `\n【礼物底细】${lines.join("")}` : "";
}
