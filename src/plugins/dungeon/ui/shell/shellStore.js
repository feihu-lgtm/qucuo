// 副本三栏外壳的会话桥（插件内部）：地宫屏挂在中栏时把「此刻能做的事」登记在这里，
// 左栏地图、右栏开关与事件段从这里取动作，进度本身仍由地宫屏持有并落存档槽 dungeonRun.active。
// 主干只经 sessionUiStore.dungeonShell 知道「外壳此刻要不要接管」，不碰这里。
import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";
import { sessionUiStore } from "../../../../store/sessionUiStore.js";

// mode："map" 地宫与村口大集（进度在存档槽 dungeonRun.active），"ceremony" 红白喜事（进度在 varTree.世界.盛事[ceremonyId]）
const IDLE = Object.freeze({ open: false, busy: false, mode: "map", ceremonyId: null, building: null, actions: {} });
export const dungeonShellStore = createStore(() => IDLE);
export const useDungeonShell = (selector) => useStore(dungeonShellStore, selector);

/** 地宫屏进入内层、或盛事界面打开后登记：building 供外壳显示名号，actions 是该界面自己的处理器 */
export function openDungeonShell({ building, actions, mode = "map", ceremonyId = null }) {
  dungeonShellStore.setState({ open: true, busy: false, mode, ceremonyId, building: building || null, actions: actions || {} });
  sessionUiStore.setState({ dungeonShell: { id: building?.dungeonId || building?.id || "", name: building?.name || "", mode } });
}

export function updateDungeonShell(patch) {
  if (!dungeonShellStore.getState().open) return;
  dungeonShellStore.setState(patch);
}

export function closeDungeonShell() {
  dungeonShellStore.setState(IDLE);
  sessionUiStore.setState({ dungeonShell: null });
}
