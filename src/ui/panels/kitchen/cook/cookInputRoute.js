// 输入框直接备料（起灶统一 QZ-2.4）：人在灶前，说的话里有菜谱名，或食材名加做/炒/炖/烤/蒸/腌/来一/整一，
// 就把料放进主厨面板的料槽并打开面板，和西蜀 onCommand 相同。只开面板、不改任何账、不跑回合。
import { gameStore } from "../../../../store/gameStore.js";
import { cookDraftFromIntent } from "../../../../store/kitchen/cookPanelView.js";
import { openStovePanel } from "../stove/stoveUi.js";
import { cookDraft } from "./cookDraft.js";

export function cookTextRouter(input) {
  const hit = cookDraftFromIntent(gameStore.getState(), input);
  if (!hit) return null;
  if (cookDraft.getState().pending) {
    cookDraft.getState().set({ warn: "这一锅还在掌火，出锅后再备下一道。" });
    openStovePanel("cook");
    return { handled: true };
  }
  cookDraft.getState().set({ ...hit.draft, tag: null, warn: hit.warn });
  openStovePanel("cook");
  return { handled: true };
}
