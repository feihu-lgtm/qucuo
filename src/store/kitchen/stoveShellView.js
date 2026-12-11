// 起灶外壳一帧（起灶统一 QZ-1.2）：左栏西蜀版面要的全部只读数据，拼自契约门面与现有驻灶视图。
// 只读不写；字段缺了就给默认值，各线的账落地后这里自动读到。
import { kitchenModeView } from "../kitchenView.js";
import { stoveSessionView } from "./stoveSessionView.js";
import { dishStoreView } from "./dishView.js";
import { suTangLedgerView } from "./suTangView.js";
import { campSessionView } from "./campView.js";
import { getBuildingsForLocation } from "../../domain/data/buildings/qucuoBuildings.js";
import { ownedCookware } from "../../domain/rules/economy/cooking.js";
import { pantryForState } from "../../domain/rules/kitchen/kitchenPantry.js";

/** 这口灶的建筑（打开灶房面板用）：按驻灶记下的据点与灶 id 找；找不到返回 null */
export function stoveVenueBuilding(district, venueId) {
  if (!district || !venueId) return null;
  const found = getBuildingsForLocation(district).find((b) => b?.id === venueId);
  return found ? { ...found, district } : null;
}

export function stoveShellView(state) {
  const mode = kitchenModeView(state);
  const session = stoveSessionView(state);
  const dishes = dishStoreView(state);
  const su = suTangLedgerView(state);
  const { district, innerRoom } = mode.location || {};
  const money = Number(state?.char?.money);
  const camp = campSessionView(state);
  const inv = Array.isArray(state?.inv) ? state.inv : [];
  const pantry = camp.camping ? null : pantryForState(state);
  const baseCookware = Array.isArray(mode.cookware) ? mode.cookware : [];
  const cookware = pantry?.items?.length
    ? [
      ...baseCookware,
      ...ownedCookware([...inv, ...pantry.items]).filter((c) => !baseCookware.some((e) => (e.id || e.name) === (c.id || c.name))),
    ]
    : baseCookware;
  return {
    atStove: session.atStove,
    // 野炊时地点取篝火所在（驻灶账不记 district/innerRoom 两键，记在场合位 scene 里）
    place: camp.camping ? camp.place : ([district, innerRoom].filter(Boolean).join("·") || mode.venueId || "灶房"),
    camp,
    clockLabel: mode.clock.label,
    money: Number.isFinite(money) ? money : 0,
    servedToday: mode.servedToday,
    earningsToday: mode.earningsToday,
    guests: mode.guests,
    dishes: dishes.dishes,
    dishCapacity: dishes.capacity,
    cookware,
    techniques: mode.techniques,
    flavors: mode.flavors,
    suTang: su.present ? { present: true, mood: mode.suTang?.mood || null, favor: mode.suTang?.favor ?? null } : { present: false, mood: null, favor: null },
    venueBuilding: stoveVenueBuilding(district, session.venueId),
    mode,
  };
}
