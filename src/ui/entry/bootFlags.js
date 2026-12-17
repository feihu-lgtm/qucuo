// 开局标记：「返回主菜单」靠一次性标记 + 整页刷新回到开始界面（刷新最干净，崩因不会残留）。
// 读写这个标记的地方只有这里：游戏内顶栏的「主菜单」、崩溃兜底的「返回」、启动时的判断。
const FORCE_START_KEY = "wuxia_mud_force_start_screen";

function setForceStartScreenFlag() {
  try { sessionStorage.setItem(FORCE_START_KEY, "1"); } catch { /* 无痕模式等拿不到会话存储时照常刷新 */ }
}

// 只读不清：启动抽签前判断这次刷新是不是「返回主菜单」
export function peekForceStartScreenFlag() {
  try { return sessionStorage.getItem(FORCE_START_KEY) === "1"; } catch { return false; }
}

// 读到后立刻清除，只在这一次刷新里生效，不会把后续所有刷新都焊死在开始界面。
export function consumeForceStartScreenFlag() {
  try {
    const flagged = sessionStorage.getItem(FORCE_START_KEY) === "1";
    if (flagged) sessionStorage.removeItem(FORCE_START_KEY);
    return flagged;
  } catch { return false; }
}

// 打标记并刷新：回到开始界面
export function reloadToStartScreen() {
  setForceStartScreenFlag();
  window.location.reload();
}
