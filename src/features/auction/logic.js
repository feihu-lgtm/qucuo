import { add, set, updateField } from "../../domain/rules/state/applyWrite.js";
import { AUCTION_LOT } from "../../domain/rules/economy/auction.js";
import { invHasItemNamed } from "../../domain/rules/map/safeHouse.js";
import { makeItem } from "../../domain/rules/economy/equipment.js";
import { makeItemSmart } from "../../domain/data/items/catalog.js";
import { NOTE_SOURCE } from "../../domain/rules/memory/note.js";

export function auctionWin(state, finalPrice) {
  if ((state.char.money || 0) < finalPrice) return { logs: [{ t: "sys", text: "  你付不出这笔钱，掌槌的脸色很难看。" }] };
  if (invHasItemNamed(state.inv, AUCTION_LOT.name)) return { logs: [] };
  const lot = makeItemSmart({ name: AUCTION_LOT.name, category: AUCTION_LOT.category, quality: AUCTION_LOT.quality, desc: AUCTION_LOT.desc }, makeItem);
  return {
    changes: {
      char: updateField("char", add("char.money", -finalPrice)),
      inv: updateField("inv", (inv) => set("inv", [...inv, lot])),
    },
    logs: [
      { t: "sys", text: `  （以${finalPrice}两拍得「${AUCTION_LOT.name}」）` },
      { t: "loot", text: `✦ 得「${AUCTION_LOT.name}」`, item: lot, source: "auction" },
    ],
    note: { text: `在锦官城宝丰拍卖行以${finalPrice}两拍得「${AUCTION_LOT.name}」。`, source: NOTE_SOURCE.NARRATIVE },
    settle: `在锦官城宝丰拍卖行，以${finalPrice}两拍得一件前朝蜀王旧邸的「${AUCTION_LOT.name}」，掌槌落下，伙计把东西用红布包好递到手上`,
  };
}

// WO-26H 加拍：掘藏/古墟类事件传到本地后，拍卖行多一件对应来历的拍品。
// 拍品实例化走 makeItemSmart（catalog 具名物词条以 catalog 为准），不手写简化物品对象。
export const AUCTION_EXTRA_LOT = Object.freeze({
  name: "天铁九股黑杵",
  category: "weapon",
  quality: "紫",
  desc: "琼隆古墟掘藏出土的天铁法杵，九股拧成，入手沉寒。",
  price: 600, // 加拍一口价（紫档兵刃行市）
});

export function auctionExtraWin(state, { price, origin } = {}) {
  if (!Number.isFinite(price) || price <= 0) return { logs: [{ t: "err", text: "  数额无效" }] };
  if ((state.char.money || 0) < price) return { logs: [{ t: "sys", text: "  你付不出这笔钱，掌槌的脸色很难看。" }] };
  if (invHasItemNamed(state.inv, AUCTION_EXTRA_LOT.name)) return { logs: [] };
  const lot = makeItemSmart({ name: AUCTION_EXTRA_LOT.name, category: AUCTION_EXTRA_LOT.category, quality: AUCTION_EXTRA_LOT.quality, desc: AUCTION_EXTRA_LOT.desc }, makeItem);
  const originPart = origin ? `（来由：${origin}）` : "";
  return {
    changes: {
      char: updateField("char", add("char.money", -price)),
      inv: updateField("inv", (inv) => set("inv", [...inv, lot])),
    },
    logs: [
      { t: "sys", text: `  （以${price}两拍得加拍物件「${AUCTION_EXTRA_LOT.name}」${originPart}）` },
      { t: "loot", text: `✦ 得「${AUCTION_EXTRA_LOT.name}」`, item: lot, source: "auction" },
    ],
    note: { text: `在拍卖行以${price}两拍得加拍物件「${AUCTION_EXTRA_LOT.name}」。`, source: NOTE_SOURCE.NARRATIVE },
    settle: `在拍卖行以${price}两拍下加拍的「${AUCTION_EXTRA_LOT.name}」，伙计用红布包好递到手上`,
  };
}
