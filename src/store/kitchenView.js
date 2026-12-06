// KITCHEN-2 驻灶营业 store 视图：UI 不直连 plugins/kitchen（插件边界守卫），
// 经本视图转一手——只读推导，零状态写入。
import { gameStore } from "./gameStore.js";
import {
  kitchenSessionOf, kitchenOpenAt, kitchenMenu, wishTagFor, firesideFacts,
  SERVICE_OPEN_TICK, SERVICE_CLOSE_TICK,
} from "../plugins/kitchen/rules/sessionCore.js";
import { cookLedgerOf, POT_DAILY_CAP } from "../domain/rules/economy/cookArt.js";
import { dayOfTime } from "../domain/rules/economy/pouch.js";

// 驻灶营业界面一帧所需的全部只读数据：模式账、时辰开合、8 道菜库、
// 在座客（含 ⟦心愿⟧ 提示词事实）、今日潜能、夜话事实束。
export function kitchenPanelView({ presentNpcs = [] } = {}) {
  const state = gameStore.getState();
  const session = kitchenSessionOf(state);
  const ledger = cookLedgerOf(state);
  const day = dayOfTime(state.time);
  const byName = new Map((presentNpcs || []).map((n) => [n?.name, n]));
  const guests = session.seats.map((name) => {
    const npc = byName.get(name) || { name };
    return { name, wish: wishTagFor(npc), npc };
  });
  return {
    active: session.active,
    venueId: session.venueId,
    open: kitchenOpenAt(state.time),
    serviceWindow: { openTick: SERVICE_OPEN_TICK, closeTick: SERVICE_CLOSE_TICK },
    guests,
    menu: kitchenMenu(state),
    potToday: ledger.potDay === day ? ledger.potToday : 0,
    potCap: POT_DAILY_CAP,
    servedToday: session.servedToday,
    earningsToday: session.earningsToday,
    draft: [...session.draft],
    fireside: firesideFacts(state),
  };
}
