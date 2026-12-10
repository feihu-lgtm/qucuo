// 起灶外壳的两张登记表（起灶统一·契约）：
//   面板登记表——五个面板位（主厨、备餐、副厨、工坊、黄历），各线把自己的面板组件登记上来；
//   右栏菜单登记表——每一项写明显示名、单键快捷、排序，以及点了打开哪个面板或做哪件事。
// 外壳只读这两张表，不认识任何一条线的组件；没登记的位置不出现，界面上不留占位。
export const STOVE_PANEL_SLOTS = Object.freeze(["cook", "serve", "snack", "workshop", "almanac"]);

const panels = new Map();
const menu = new Map();

export function registerStovePanel(slot, Component) {
  if (!STOVE_PANEL_SLOTS.includes(slot)) throw new Error(`起灶面板位不存在：${slot}`);
  if (typeof Component !== "function") throw new Error(`起灶面板 ${slot} 不是组件`);
  panels.set(slot, Component);
}

export function stovePanelOf(slot) {
  return panels.get(slot) || null;
}

/**
 * 菜单项：{ key, label, order, hotkey?, panel?, action?, enabledOf?(ctx) }
 * panel 指向一个面板位，action 是点了以后要做的事（收到外壳给的 ctx）；两者至少有一个。
 */
export function registerStoveMenuItem(item) {
  if (!item || typeof item.key !== "string" || !item.key) throw new Error("菜单项缺 key");
  if (typeof item.label !== "string" || !item.label) throw new Error(`菜单项 ${item.key} 缺显示名`);
  if (!Number.isFinite(item.order)) throw new Error(`菜单项 ${item.key} 缺排序`);
  if (item.hotkey != null && !/^[A-Z]$/.test(item.hotkey)) throw new Error(`菜单项 ${item.key} 的快捷键须为单个大写字母`);
  if (item.panel != null && !STOVE_PANEL_SLOTS.includes(item.panel)) throw new Error(`菜单项 ${item.key} 指向不存在的面板位`);
  if (item.panel == null && typeof item.action !== "function") throw new Error(`菜单项 ${item.key} 既无面板也无动作`);
  const taken = [...menu.values()].find((m) => m.key !== item.key && item.hotkey && m.hotkey === item.hotkey);
  if (taken) throw new Error(`快捷键 ${item.hotkey} 已被「${taken.label}」占用`);
  menu.set(item.key, Object.freeze({ ...item }));
}

export function stoveMenuItems() {
  return [...menu.values()].sort((a, b) => a.order - b.order);
}

/** 只给测试用：清空两张表 */
export function resetStoveRegistry() {
  panels.clear();
  menu.clear();
}
