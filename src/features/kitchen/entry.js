// 厨房直达入口复用借灶门槛与真实内层出口；只给方案，不移动、不写账。
import { getBuildingsForLocation } from "../../domain/data/buildings/qucuoBuildings.js";
import { BUILDING_TYPE } from "../../domain/data/buildings/buildingType.js";
import { getBuildingIdForInnerRoom, getInnerRoomNames, hasInnerMap, visibleInnerExits } from "../../domain/rules/map/innerMap.js";
import { isInDungeonSession } from "../../domain/rules/npc/dungeonOccupancy.js";
import { frontRoomOf, probeBorrow } from "../../domain/rules/kitchen/kitchenBorrow.js";
import { readStove } from "../../domain/rules/kitchen/qizaoLedger.js";

export function kitchenEntriesAt(state) {
  const district = state?.room?.name;
  if (!district || isInDungeonSession(state) || readStove(state?.varTree).atStove) return [];
  const inner = state?.innerRoomName || null;
  const mapped = hasInnerMap(district);
  return getBuildingsForLocation(district).filter((b) => b.type === BUILDING_TYPE.KITCHEN).flatMap((building) => {
    const targetRoom = getInnerRoomNames(district).find((name) => getBuildingIdForInnerRoom(district, name) === building.id) || null;
    const here = mapped ? inner === targetRoom : true;
    if (!here && inner !== frontRoomOf(building, district)) return [];
    const dir = !here && Object.entries(visibleInnerExits(district, inner, state)).find(([, name]) => name === targetRoom)?.[0];
    const probe = probeBorrow(state, building.id);
    const reason = !here && !dir ? "通往后厨的路还没开放" : probe.reason || null;
    return [{ building: { ...building, district }, targetRoom, dir: dir || null, here,
      enabled: !reason, reason, cost: probe.cost || 0,
      label: probe.cost ? `付 ${probe.cost} 两借灶做菜` : probe.status === "eligible" ? "借灶做菜" : "起灶做菜",
      hint: probe.rule?.hint || "在此起灶做菜" }];
  });
}
