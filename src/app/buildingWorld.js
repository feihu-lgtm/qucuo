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
export { routeStatus, routePrice, escortNotice } from "../domain/rules/livingWorld/buildingRules/transport.js";
export { dynamicBounties, raiderBountyClaimable } from "../domain/rules/livingWorld/buildingRules/bounty.js";
export { templeBlessing, prayGain, almsGain } from "../domain/rules/livingWorld/buildingRules/temple.js";
export { tuitionMod, tuitionPrice, wuguanNote, sectGate } from "../domain/rules/livingWorld/buildingRules/sect.js";
export { dailyOpera, restaurantPriceMod, dishPrice, restaurantMenuLike, isOperaItem, operaSpreadEvent } from "../domain/rules/livingWorld/buildingRules/venue.js";
import { dynamicBounties as dynBountiesRule } from "../domain/rules/livingWorld/buildingRules/bounty.js";
import { sectGate as sectGateRule } from "../domain/rules/livingWorld/buildingRules/sect.js";
import { getTension } from "../domain/rules/conflict/tension.js";
import { SECT_MEMBER_FLAGS } from "../domain/rules/character/factionEntry.js";

// WO-26C：注册表留在 app 层——界面只传透镜与编队册，不自己碰 registry
export function dynamicBountiesFor(lens, squadBook) {
  return dynBountiesRule(lens, squadBook, livingRegistry());
}

// WO-26E：山门闸一站式——界面给状态切片与目标门派，不读 varTree 张力细节
export function sectGateForState(stateSlice, targetSect, stats) {
  const playerSect = Object.entries(SECT_MEMBER_FLAGS).find(([, flag]) => (stateSlice.flags || []).includes(flag))?.[0] ?? null;
  const tension = playerSect && targetSect && playerSect !== targetSect
    ? getTension(stateSlice.varTree?.世界?.tension, playerSect, targetSect)
    : 0;
  return sectGateRule(lensFor(stateSlice, {}, stats || {}), tension);
}

// 物品菜单的确定性数值与特效字段：界面层不直接引领域规则（ItemActionMenu 有「不引 domain/rules」的冻结守卫）
export { buildItemMenuFacts } from "../domain/rules/economy/itemInspectFact.js";

