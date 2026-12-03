// 结算侧透镜：feature 纯函数在落账当下重算活世界切片，
// 与界面 useBuildingLens 同一套 buildingLens 口径——显示价与实付价同源。
// 注册表是纯数据，这里懒缓存一份，结算路径不依赖 app 层缓存。
import { buildDefaultRegistry } from "../../domain/data/livingWorld/index.js";
import { buildingLens } from "../../domain/rules/livingWorld/buildingLens.js";
import { selectEffectiveStats } from "../stats/logic.js";

let registry = null;
const livingRegistry = () => (registry ||= buildDefaultRegistry());

/**
 * @param state  游戏状态（time/varTree/room/innerRoomName/char/skills…）
 * @param district 据点名；缺省取当前房间所在据点
 */
export function worldLensForState(state, district) {
  const stats = selectEffectiveStats(state)?.effectiveSpecialNow || state?.char?.special || {};
  return buildingLens(
    { time: state?.time, varTree: state?.varTree, room: state?.room, innerRoomName: state?.innerRoomName },
    { district: district || state?.room?.name },
    { registry: livingRegistry(), stats },
  );
}
