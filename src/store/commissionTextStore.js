// 告示栏委托卡片的现写文字（标题、事由、箱底报酬名与来历），按委托 id 缓存在本次会话里。
// 不进存档：接单时整段文字随快照锁进 questProgress，没接的单子下次打开再现写一回。
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";

export const commissionTextStore = createStore(() => ({ texts: {}, boards: {} }));
export const useCommissionTexts = (selector) => useStore(commissionTextStore, selector);

export function putCommissionTexts(entries) {
  if (!entries?.length) return;
  commissionTextStore.setState((s) => ({ texts: { ...s.texts, ...Object.fromEntries(entries.map((e) => [e.id, e])) } }));
}

// 同一块榜同一窗口只请一次（pending / done / failed）
export function markBoardWriting(key, status) {
  commissionTextStore.setState((s) => ({ boards: { ...s.boards, [key]: status } }));
}
