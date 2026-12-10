// 野炊门面（起灶统一 W3-4 · QZ-7.4）：「起灶」入口与篝火这一摊的只读视图。只读不写，空档给默认值；
// 界面不直连 domain/rules，起灶按钮、篝火来客卡、挂牌灰按钮原因都经这里转手。
import { readStove } from "../../domain/rules/kitchen/qizaoLedger.js";
import { COOKWARE } from "../../domain/rules/economy/cooking.js";
import {
  CAMP_GUEST_CAP, campAway, campBlocksService, campCookBonus, campSceneOf, campStoveEntry,
} from "../../domain/rules/kitchen/campCooking.js";
import { campPlaceLabel } from "../../domain/rules/kitchen/campCookingCopy.js";

/** 中栏行动条的「起灶」按钮：null 表示此地不出按钮（没有能野炊的锅、不在野外、已在野炊） */
export function campStoveEntryView(state) {
  return campStoveEntry(state);
}

/** 篝火这一摊：是否在野炊、在哪、架的哪口锅、火边坐着谁、人是否离了火、挂牌为什么灰 */
export function campSessionView(state) {
  const stove = readStove(state?.varTree);
  const scene = campSceneOf(stove);
  if (!scene) {
    return { camping: false, district: null, innerRoom: null, place: null, potName: null, guests: [], guestCap: CAMP_GUEST_CAP, seatOpen: false, away: false, bonus: 0, serviceBlocked: null };
  }
  const pot = COOKWARE.find((c) => c.id === scene.cookwareId);
  return {
    camping: true,
    district: scene.district || null,
    innerRoom: scene.innerRoom || null,
    place: campPlaceLabel(scene.district, scene.innerRoom),
    potName: pot?.name || null,
    guests: [...stove.queue],
    guestCap: CAMP_GUEST_CAP,
    seatOpen: stove.queue.length < CAMP_GUEST_CAP,
    away: campAway(state),
    bonus: campCookBonus(state),
    serviceBlocked: campBlocksService(state),
  };
}
