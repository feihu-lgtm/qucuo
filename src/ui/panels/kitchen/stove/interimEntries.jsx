// 起灶外壳的过渡登记（起灶统一 QZ-1.2）：线 2 面板还没落地，先把现有能用的东西登记上来，
// 不让玩家开了灶却无事可做。备餐面板已由 W2-2 ServePanel 接管，此处只留主厨与熄火出灶。
import { registerStoveMenuItem } from "../stoveRegistry.js";

export function registerInterimStoveEntries() {
  registerStoveMenuItem({
    key: "cook", label: "主厨", order: 10, hotkey: "C",
    action: (ctx) => ctx.openVenueBuilding(),
    enabledOf: (ctx) => (ctx.view.venueBuilding ? true : "这口灶没有灶房面板"),
  });
  registerStoveMenuItem({
    key: "exit", label: "熄火出灶", order: 90,
    action: (ctx) => ctx.handlers.handleKitchenExit?.(),
  });
}
