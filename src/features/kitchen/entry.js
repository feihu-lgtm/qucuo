// 厨房直达入口复用借灶门槛、建筑闭门规则与真实内层出口；只给方案，不移动、不写账。
import { getBuildingsForLocation } from "../../domain/data/buildings/qucuoBuildings.js";
import { BUILDING_TYPE } from "../../domain/data/buildings/buildingType.js";
import { getBuildingIdForInnerRoom, getInnerRoomNames, hasInnerMap, visibleInnerExits } from "../../domain/rules/map/innerMap.js";
import { isInDungeonSession } from "../../domain/rules/npc/dungeonOccupancy.js";
import { buildingClosedReason } from "../../domain/rules/economy/strongholdGate.js";
import { frontRoomOf, probeBorrow } from "../../domain/rules/kitchen/kitchenBorrow.js";
import { readStove } from "../../domain/rules/kitchen/qizaoLedger.js";

export function kitchenEntriesAt(state) {
  const district = state?.room?.name;
  if (!district || isInDungeonSession(state) || readStove(state?.varTree).atStove) return [];
  const inner = state?.innerRoomName || null;
  const mapped = hasInnerMap(district);
  const exits = mapped ? visibleInnerExits(district, inner, state) : {};
  return getBuildingsForLocation(district).filter((b) => b.type === BUILDING_TYPE.KITCHEN).flatMap((building) => {
    // 一口灶可以占几间屋（溪边小屋的灶房与灶棚共用 kitchen_xibian）：站在任意一间都算到灶前
    const rooms = mapped ? getInnerRoomNames(district).filter((name) => getBuildingIdForInnerRoom(district, name) === building.id) : [];
    const here = mapped ? rooms.includes(inner) : true;
    const targetRoom = here ? inner : rooms.find((name) => name !== inner && Object.values(exits).includes(name)) || null;
    if (!here && mapped && inner !== frontRoomOf(building, district)) return [];
    const dir = !here && Object.entries(exits).find(([, name]) => name === targetRoom)?.[0];
    const closed = buildingClosedReason({ ...building, district }, district, state?.varTree);
    const probe = probeBorrow(state, building.id);
    const reason = closed || (!here && !dir ? "通往后厨的路还没开放" : probe.reason || null);
    return [{ building: { ...building, district }, targetRoom, dir: dir || null, here,
      enabled: !reason, reason, cost: probe.cost || 0,
      label: probe.cost ? `付 ${probe.cost} 两借灶做菜` : probe.status === "eligible" ? "借灶做菜" : "起灶做菜",
      hint: probe.rule?.hint || "在此起灶做菜" }];
  });
}
