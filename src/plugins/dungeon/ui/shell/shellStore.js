// 副本三栏外壳的会话桥（插件内部）：地宫屏挂在中栏时把「此刻能做的事」登记在这里，
// 左栏地图、右栏开关与事件段从这里取动作，进度本身仍由地宫屏持有并落存档槽 dungeonRun.active。
// 主干只经 sessionUiStore.dungeonShell 知道「外壳此刻要不要接管」，不碰这里。
import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";
import { sessionUiStore } from "../../../../store/sessionUiStore.js";

const IDLE = Object.freeze({ open: false, busy: false, building: null, actions: {} });
export const dungeonShellStore = createStore(() => IDLE);
export const useDungeonShell = (selector) => useStore(dungeonShellStore, selector);

/** 地宫屏进入内层后登记：building 供外壳显示名号，actions 是地宫屏自己的处理器 */
export function openDungeonShell({ building, actions }) {
  dungeonShellStore.setState({ open: true, busy: false, building: building || null, actions: actions || {} });
  sessionUiStore.setState({ dungeonShell: { id: building?.dungeonId || building?.id || "", name: building?.name || "" } });
}

export function updateDungeonShell(patch) {
  if (!dungeonShellStore.getState().open) return;
  dungeonShellStore.setState(patch);
}

export function closeDungeonShell() {
  dungeonShellStore.setState(IDLE);
  sessionUiStore.setState({ dungeonShell: null });
}
