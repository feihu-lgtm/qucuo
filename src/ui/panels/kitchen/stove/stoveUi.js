// 起灶外壳的界面态（纯界面态，不进存档）：中栏下拉开着哪个面板位。
import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";

export const stoveUi = createStore(() => ({ openSlot: null }));
export const useStoveUi = (selector) => useStore(stoveUi, selector);
export const openStovePanel = (slot) => stoveUi.setState({ openSlot: slot || null });
export const closeStovePanel = () => stoveUi.setState({ openSlot: null });
