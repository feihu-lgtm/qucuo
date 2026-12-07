// 战后四段铁序的第④段闸门：同伴旁观搭话（companionChatterTick 异步回包）若在切磋进行中回来，
// 先压住不落日志，等切磋收尾把 ① 结算、② 正文回填锚点、③ 市井恶行收场都落完再放出来——
// 不会插到战斗结算前面。没在切磋时照常即时落。
import { sessionUiStore } from "../../store/sessionUiStore.js";

const held = [];
export const isDueling = () => !!sessionUiStore.getState().duelingNpc;

export function flushAfterDuel() {
  for (const fn of held.splice(0)) {
    try { fn(); } catch { /* 单条搭话出错不影响其余 */ }
  }
}

export function afterDuel(fn) {
  if (isDueling()) { held.push(fn); return; }
  flushAfterDuel(); // 兜底：万一收尾没放闸（如切磋界面被关掉），下一次落话前先把压住的放出来
  fn();
}

export const heldAfterDuelCount = () => held.length;
