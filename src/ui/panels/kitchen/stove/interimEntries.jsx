// 起灶外壳的过渡登记（起灶统一 QZ-1.2）：各线面板落地前先把现有能用的东西登记上来，
// 不让玩家开了灶却无事可做。各线落地后在自己的包里用同一个 key 登记替换，这里的对应项随之删掉。
// 主厨已由 W2-1 CookPanel（kitchen/cook/）接管，备餐已由 W2-2 ServePanel 接管，此处只留熄火出灶。
import { registerStoveMenuItem } from "../stoveRegistry.js";

export function registerInterimStoveEntries() {
  registerStoveMenuItem({
    key: "exit", label: "熄火出灶", order: 90,
    action: (ctx) => ctx.handlers.handleKitchenExit?.(),
  });
}
