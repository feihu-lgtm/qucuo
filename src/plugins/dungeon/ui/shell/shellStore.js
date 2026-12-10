// 副本三栏外壳的会话桥（插件内部）：地宫屏或盛事界面打开时把「此刻能做的事」登记在这里，
// 左栏地图、右栏开关与事件段从这里取动作；进度本身仍由各自的界面持有。
// 主干只经 sessionUiStore.dungeonShell 知道「外壳此刻要不要接管」，不碰这里。
//
// 登记按「谁登记的」分开记（Devin Review，PR 998）：盛事开着时进了村口大集内层，地宫屏的登记压在上面；
// 大集暂离或结算只撤掉自己那一份，盛事的登记重新露出来，外壳接着显示盛事，不会两头都丢。
import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";
import { sessionUiStore } from "../../../../store/sessionUiStore.js";

// mode："map" 地宫与村口大集（进度在存档槽 dungeonRun.active），"ceremony" 红白喜事（进度在 varTree.世界.盛事[ceremonyId]）
// fighting：盛事里自动结算的一场打斗（压轴武解、血债动武、擂台车轮战）从点下到落账之间为 true，外壳据此锁开关与战备
// mode "venue"：跑马会期与厨艺大赛，venueKind 是 "paoma" | "cookoff"，ceremonyId 记那一场的 id
const IDLE = Object.freeze({ open: false, busy: false, fighting: false, mode: "map", ceremonyId: null, venueKind: null, building: null, actions: {} });
export const dungeonShellStore = createStore(() => IDLE);
export const useDungeonShell = (selector) => useStore(dungeonShellStore, selector);

let registrations = [];
const ownerOf = (mode, ceremonyId) => (mode === "ceremony" ? `ceremony:${ceremonyId}` : mode === "venue" ? `venue:${ceremonyId}` : "map");

function showTop() {
  const top = registrations[registrations.length - 1];
  if (!top) {
    dungeonShellStore.setState(IDLE);
    sessionUiStore.setState({ dungeonShell: null });
    return;
  }
  dungeonShellStore.setState(top.entry);
  const { building, mode } = top.entry;
  sessionUiStore.setState({ dungeonShell: { id: building?.dungeonId || building?.id || "", name: building?.name || "", mode } });
}

/** 地宫屏进入内层、或盛事界面打开后登记：building 供外壳显示名号，actions 是该界面自己的处理器。返回登记者，撤销时原样交回 */
export function openDungeonShell({ building, actions, mode = "map", ceremonyId = null, venueKind = null }) {
  const owner = ownerOf(mode, ceremonyId);
  const entry = { ...IDLE, open: true, mode, ceremonyId, venueKind, building: building || null, actions: actions || {} };
  registrations = [...registrations.filter((r) => r.owner !== owner), { owner, entry }];
  showTop();
  return owner;
}

/** 只改自己那一份登记；它正在最上面时外壳立刻跟着变 */
export function updateDungeonShell(patch, owner = "map") {
  const at = registrations.findIndex((r) => r.owner === owner);
  if (at < 0) return;
  registrations = registrations.map((r, i) => (i === at ? { ...r, entry: { ...r.entry, ...patch } } : r));
  if (at === registrations.length - 1) showTop();
}

/** 撤掉自己那一份登记（缺省是地宫屏的 "map"）；"*" 清空全部，只给读档与测试用 */
export function closeDungeonShell(owner = "map") {
  registrations = owner === "*" ? [] : registrations.filter((r) => r.owner !== owner);
  showTop();
}
