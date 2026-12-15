// 主厨面板草稿（纯界面态，不进存档）：料槽、技法、锅、味型、打算、标签筛选、警告行、刚出锅的那一样。
// 输入框备料与面板共用这一份：路由填好草稿再开面板，面板打开就是填好的样子。
import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";
import { emptyCookDraft } from "../../../../store/kitchen/cookPanelView.js";

export const cookDraft = createStore((set) => ({
  ...emptyCookDraft(),
  tag: null,
  warn: "",
  pending: false,
  request: null,
  result: "",
  set: (patch) => set(patch),
  // 开火成功后只清料槽与打算，技法、锅、味型留着接着做下一道（西蜀 openCook 同口径）
  clearSlots: () => set({ slots: emptyCookDraft().slots, intent: "", warn: "", result: "" }),
  reset: () => set({ ...emptyCookDraft(), tag: null, warn: "", pending: false, request: null, result: "" }),
}));

export const useCookDraft = (selector) => useStore(cookDraft, selector);

/** 草稿里交给开火处理器的部分 */
export function cookDraftPayload(s) {
  return { slots: [...s.slots], techniqueId: s.techniqueId, cookwareId: s.cookwareId, flavorId: s.flavorId, intent: s.intent };
}
