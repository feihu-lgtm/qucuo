// app 层：建筑透镜的入口。注册表只建一次；界面经这里取透镜，不直接 import domain/rules。
import { buildDefaultRegistry } from "../domain/data/livingWorld/index.js";
import { applyWorldPriceToShopItems, buildingLens, lensIsEmpty, worldPriceNotes } from "../domain/rules/livingWorld/buildingLens.js";
import { pickLayerText, mapDualShopItems } from "../domain/rules/world/dualCopy.js";
import { paomaMarketPriceMod } from "../domain/rules/festival/rules.js";

let registry = null;
const livingRegistry = () => (registry ||= buildDefaultRegistry());

export function lensFor(state, building, stats) {
  return buildingLens(state, building, { registry: livingRegistry(), stats });
}

export { applyWorldPriceToShopItems, lensIsEmpty, worldPriceNotes, pickLayerText, mapDualShopItems, paomaMarketPriceMod };
export { serviceQuote, serviceWorldMod, INN_SERVICE_CAT } from "../domain/rules/livingWorld/buildingRules/inn.js";
export { bankRateMult, bankNote, pawnNote, pawnPledgeQuote, pawnRedeemQuote } from "../domain/rules/livingWorld/buildingRules/finance.js";
export { craftCostMod, craftQuote, craftNote } from "../domain/rules/livingWorld/buildingRules/craft.js";
export { auctionExtraLotEvents, gambleStoneSupply, marketNote } from "../domain/rules/livingWorld/buildingRules/market.js";
export { festivalBetCap, festivalOddsMult, festivalNote, FESTIVAL_BASE_BET_CAP } from "../domain/rules/livingWorld/buildingRules/festival.js";
export { chronicleCopyBook, chronicleCopyAvailable } from "../domain/rules/livingWorld/buildingRules/library.js";
