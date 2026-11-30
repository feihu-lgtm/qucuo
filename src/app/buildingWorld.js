// app 层：建筑透镜的入口。注册表只建一次；界面经这里取透镜，不直接 import domain/rules。
import { buildDefaultRegistry } from "../domain/data/livingWorld/index.js";
import { applyWorldPriceToShopItems, buildingLens, lensIsEmpty, worldPriceNotes } from "../domain/rules/livingWorld/buildingLens.js";

let registry = null;
const livingRegistry = () => (registry ||= buildDefaultRegistry());

export function lensFor(state, building, stats) {
  return buildingLens(state, building, { registry: livingRegistry(), stats });
}

export { applyWorldPriceToShopItems, lensIsEmpty, worldPriceNotes };
