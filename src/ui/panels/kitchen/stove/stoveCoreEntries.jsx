// 起灶外壳自带的菜单项（起灶统一 W4-1，过渡登记表 interimEntries 退场后转正）：熄火出灶。
// 日常灶台走 handleKitchenExit；野炊时这一项改调 handleCampExtinguish（剩菜按份打包入囊、火边来客离席）。
import { registerStoveMenuItem } from "../stoveRegistry.js";

export const STOVE_EXIT_MENU_ITEM = Object.freeze({
  key: "exit", label: "熄火出灶", order: 90,
  action: (ctx) => (ctx?.view?.camp?.camping
    ? ctx.handlers?.handleCampExtinguish?.()
    : ctx.handlers?.handleKitchenExit?.()),
});

export function registerStoveCoreEntries() {
  registerStoveMenuItem(STOVE_EXIT_MENU_ITEM);
}
