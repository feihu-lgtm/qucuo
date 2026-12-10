// 主厨面板扩展插槽（起灶统一 W2-1）：别的线往主厨面板里挂东西，只在这里登记，不改 CookPanel。
//   slot："actions" 挂在开火按钮行里（开火之前）；"footer" 挂在按钮行下面、菜库上面。
//   扩展：{ key, slot, order, Component, visibleOf?(model) }，Component 收到 { ctx, onDone, model, draft }。
// 同 key 再登记就是替换；visibleOf 返回假时整块不画，界面不留占位。
export const COOK_PANEL_SLOTS = Object.freeze(["actions", "footer"]);

const extensions = new Map();

export function registerCookPanelExtension(ext) {
  if (!ext || typeof ext.key !== "string" || !ext.key) throw new Error("主厨扩展缺 key");
  if (!COOK_PANEL_SLOTS.includes(ext.slot)) throw new Error(`主厨扩展 ${ext.key} 的插槽不存在：${ext.slot}`);
  if (typeof ext.Component !== "function") throw new Error(`主厨扩展 ${ext.key} 不是组件`);
  extensions.set(ext.key, Object.freeze({ order: 50, ...ext }));
}

/** 某个插槽此刻该画的扩展，按 order 排 */
export function cookPanelExtensionsOf(slot, model) {
  return [...extensions.values()]
    .filter((e) => e.slot === slot && (typeof e.visibleOf !== "function" || e.visibleOf(model)))
    .sort((a, b) => a.order - b.order);
}

/** 只给测试用 */
export function resetCookPanelExtensions() {
  extensions.clear();
}
