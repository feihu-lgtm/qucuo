// 驻灶营业的界面选择态（纯界面态，不进存档）：左栏点选的食客、右栏选定的菜/锅/味型，
// 两栏共享同一份，所以放一个小 store，不走 props 穿三栏。
import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";

export const kitchenSelection = createStore((set) => ({
  guest: null,
  dish: 0,
  serveSeq: null,
  cookwareId: null,
  flavorId: null,
  set: (patch) => set(patch),
  reset: () => set({ guest: null, dish: 0, serveSeq: null, cookwareId: null, flavorId: null }),
}));

export const useKitchenSelection = (selector) => useStore(kitchenSelection, selector);
